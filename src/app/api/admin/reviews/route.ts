import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  verifyAdminToken,
  getReviews,
  addReview,
  updateReview,
  deleteReview,
} from '@/lib/db';

async function checkAuth(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get('admin_token')?.value;
  return verifyAdminToken(token);
}

function detectPlatform(url: string): 'instagram' | 'tiktok' | 'youtube' | 'facebook' | 'other' {
  const u = url.toLowerCase();
  if (u.includes('instagram.com') || u.includes('instagr.am')) return 'instagram';
  if (u.includes('tiktok.com')) return 'tiktok';
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube';
  if (u.includes('facebook.com') || u.includes('fb.watch')) return 'facebook';
  return 'other';
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

async function fetchImageAsDataUrl(imgUrl: string, maxBytes = 350000): Promise<string> {
  if (!imgUrl || imgUrl.startsWith('data:')) return imgUrl;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(imgUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      },
    });
    clearTimeout(timer);
    if (!res.ok) return imgUrl;
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) return imgUrl;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > maxBytes) return imgUrl;
    return `data:${contentType.split(';')[0]};base64,${buf.toString('base64')}`;
  } catch {
    return imgUrl;
  }
}

async function extractSocialPostMetadata(rawUrl: string) {
  let finalUrl = rawUrl.trim();
  const platform = detectPlatform(finalUrl);

  let authorName = '';
  let authorAvatar = '';
  let coverImage = '';
  let caption = '';

  // Follow short links (e.g. vm.tiktok.com, vt.tiktok.com)
  try {
    const headRes = await fetch(finalUrl, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
    });
    if (headRes.url) finalUrl = headRes.url;
  } catch {
    // keep rawUrl
  }

  // 1. TikTok oEmbed
  if (platform === 'tiktok') {
    const userMatch = finalUrl.match(/tiktok\.com\/@([a-zA-Z0-9._-]+)/i);
    if (userMatch) authorName = `@${userMatch[1]}`;

    try {
      const oRes = await fetch(
        `https://www.tiktok.com/oembed?url=${encodeURIComponent(finalUrl)}`
      );
      if (oRes.ok) {
        const oData = await oRes.json();
        if (oData.author_unique_id) authorName = `@${oData.author_unique_id}`;
        else if (oData.author_name && !authorName) authorName = `@${oData.author_name}`;
        if (oData.title) caption = oData.title;
        if (oData.thumbnail_url) coverImage = oData.thumbnail_url;
      }
    } catch {
      // fallback below
    }

    if (authorName) {
      const cleanHandle = authorName.replace(/^@/, '');
      authorAvatar = `https://unavatar.io/tiktok/${encodeURIComponent(cleanHandle)}`;
    }
  }

  // 2. Instagram public captioned embed parser
  if (platform === 'instagram') {
    const codeMatch = finalUrl.match(/instagram\.com\/(?:[^/]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
    if (codeMatch) {
      const shortcode = codeMatch[1];
      try {
        const embRes = await fetch(
          `https://www.instagram.com/p/${shortcode}/embed/captioned/`,
          {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
              'Accept-Language': 'ru-RU,ru;q=0.9,en-US;q=0.8',
            },
          }
        );
        if (embRes.ok) {
          const html = await embRes.text();
          const userMatch =
            html.match(/class="UsernameText"[^>]*>([^<]+)</i) ||
            html.match(/instagram\.com\/([a-zA-Z0-9._]+)\/\?utm_source=ig_embed/i);
          if (userMatch && userMatch[1] && userMatch[1] !== 'p' && userMatch[1] !== 'reel') {
            authorName = `@${userMatch[1].trim().replace(/^@/, '')}`;
          }

          const avatarMatch = html.match(/class="Avatar"[\s\S]*?<img[^>]+src="([^"]+)"/i);
          if (avatarMatch?.[1]) {
            authorAvatar = decodeHtmlEntities(avatarMatch[1]);
          }

          const mediaMatch = html.match(/class="EmbeddedMediaImage"[^>]+src="([^"]+)"/i);
          if (mediaMatch?.[1]) {
            coverImage = decodeHtmlEntities(mediaMatch[1]);
          }

          const capMatch = html.match(/class="Caption"[\s\S]*?<\/a>([\s\S]*?)<div class="CaptionComments"/i);
          if (capMatch?.[1]) {
            caption = decodeHtmlEntities(
              capMatch[1].replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim()
            );
          }
        }
      } catch {
        // fallback below
      }
    }
  }

  // 3. YouTube oEmbed (Shorts / Videos)
  if (platform === 'youtube') {
    try {
      const yRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(finalUrl)}&format=json`
      );
      if (yRes.ok) {
        const yData = await yRes.json();
        if (yData.author_name) authorName = yData.author_name.startsWith('@') ? yData.author_name : `@${yData.author_name}`;
        if (yData.title) caption = yData.title;
        if (yData.thumbnail_url) coverImage = yData.thumbnail_url;
      }
    } catch {
      // fallback below
    }
  }

  // 4. Universal Microlink fallback for missing fields (Instagram, Facebook, TikTok, etc.)
  if (!authorName || !caption || !coverImage || !authorAvatar) {
    try {
      const mlRes = await fetch(
        `https://api.microlink.io/?url=${encodeURIComponent(finalUrl)}`
      );
      if (mlRes.ok) {
        const mlJson = await mlRes.json();
        const d = mlJson?.data;
        if (d) {
          if (!authorName && d.author) {
            authorName = d.author.startsWith('@') ? d.author : `@${d.author}`;
          }
          if (!caption && (d.description || d.title)) {
            let desc = String(d.description || d.title || '');
            // Clean Instagram boilerplate prefix like '120 likes, 5 comments - username on Date: "..."'
            const igQuote = desc.match(/:\s*["«]([\s\S]+)["»]\.?$/);
            if (igQuote?.[1]) desc = igQuote[1];
            if (!authorName) {
              const igAuthor = desc.match(/-\s*([a-zA-Z0-9._]+)\s+on\s+/i);
              if (igAuthor?.[1]) authorName = `@${igAuthor[1]}`;
            }
            caption = desc.trim();
          }
          if (!coverImage && d.image?.url) {
            coverImage = d.image.url;
          }
          if (!authorAvatar && authorName && platform === 'instagram') {
            const handle = authorName.replace(/^@/, '');
            authorAvatar = `https://unavatar.io/instagram/${encodeURIComponent(handle)}`;
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // Persist CDN avatar & cover to Base64 when small enough so expiring IG/TikTok URLs never break
  const [persistedAvatar, persistedCover] = await Promise.all([
    authorAvatar ? fetchImageAsDataUrl(authorAvatar, 220000) : Promise.resolve(''),
    coverImage ? fetchImageAsDataUrl(coverImage, 450000) : Promise.resolve(''),
  ]);

  return {
    postUrl: finalUrl,
    platform,
    authorName: authorName || '@client_review',
    authorAvatar: persistedAvatar,
    coverImage: persistedCover,
    caption: caption || '',
  };
}

export async function GET() {
  try {
    const items = await getReviews();
    return NextResponse.json({ items });
  } catch (error) {
    console.error('Reviews GET error:', error);
    return NextResponse.json({ error: 'Ошибка загрузки отзывов' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const body = await request.json();

    if (body?.action === 'extract') {
      if (!body.url || typeof body.url !== 'string') {
        return NextResponse.json({ error: 'Укажите ссылку на пост' }, { status: 400 });
      }
      const extracted = await extractSocialPostMetadata(body.url);
      return NextResponse.json({ success: true, extracted });
    }

    if (!body?.postUrl || !body?.authorName) {
      return NextResponse.json(
        { error: 'Ссылка на пост и никнейм автора обязательны' },
        { status: 400 }
      );
    }

    const item = await addReview({
      postUrl: body.postUrl,
      platform: body.platform || detectPlatform(body.postUrl),
      authorName: body.authorName,
      authorAvatar: body.authorAvatar || '',
      coverImage: body.coverImage || '',
      caption: {
        ru: body.caption?.ru || '',
        ro: body.caption?.ro || body.caption?.ru || '',
        en: body.caption?.en || body.caption?.ru || '',
      },
      order: Number(body.order) || 1,
      active: body.active !== false,
    });

    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (error) {
    console.error('Reviews POST error:', error);
    return NextResponse.json({ error: 'Ошибка сохранения отзыва' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id, updates } = body;
    if (!id || !updates) {
      return NextResponse.json({ error: 'id и updates обязательны' }, { status: 400 });
    }

    const updated = await updateReview(id, updates);
    if (!updated) {
      return NextResponse.json({ error: 'Отзыв не найден' }, { status: 404 });
    }

    return NextResponse.json({ success: true, item: updated });
  } catch (error) {
    console.error('Reviews PUT error:', error);
    return NextResponse.json({ error: 'Ошибка обновления отзыва' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await checkAuth())) {
    return NextResponse.json({ error: 'Доступ запрещен' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'id обязателен' }, { status: 400 });
    }

    await deleteReview(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Reviews DELETE error:', error);
    return NextResponse.json({ error: 'Ошибка удаления отзыва' }, { status: 500 });
  }
}
