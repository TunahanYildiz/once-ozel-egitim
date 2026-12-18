import { setRequestLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { Calendar, ArrowLeft, BookOpen, User } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { MOCK_BLOGS_DETAIL, BlogPostDetail } from '@/lib/mockBlogs';
import { ALL_TEMPLATES } from '@/components/admin/blogTemplates';
import type { Metadata } from 'next';

const BASE_URL = 'https://onceozelegitim.com';

// Tell Next.js about locales to generate static routes
export async function generateStaticParams() {
  const params: { locale: string; slug: string }[] = [];
  const locales = ['tr', 'en', 'de', 'ru'];
  
  const mockSlugs = Object.keys(MOCK_BLOGS_DETAIL);
  const templateSlugs = ALL_TEMPLATES.map(t => t.slug);
  let dbSlugs: string[] = [];
  try {
    const { data } = await supabase.from('blog_posts').select('slug').eq('published', true);
    if (data) dbSlugs = data.map(d => d.slug);
  } catch(e) {}

  const allSlugs = Array.from(new Set([...mockSlugs, ...templateSlugs, ...dbSlugs]));

  for (const locale of locales) {
    for (const slug of allSlugs) {
      params.push({ locale, slug });
    }
  }
  return params;
}

async function getPostFromSupabase(slug: string, locale: string): Promise<any | null> {
  try {
    const { data, error } = await supabase
      .from('blog_posts')
      .select('*')
      .eq('slug', slug)
      .eq('published', true)
      .single();

    if (error || !data) return null;
    return {
      id: data.id,
      slug: data.slug,
      cover_url: data.cover_url,
      created_at: data.created_at,
      title: data[`title_${locale}`] || data.title_tr || data.title || '',
      summary: data[`summary_${locale}`] || data.summary_tr || data.summary || '',
      content: data[`content_${locale}`] || data.content_tr || data.content || '',
    };
  } catch {
    return null;
  }
}

function toAbsoluteUrl(url?: string | null): string {
  if (!url) return `${BASE_URL}/og-image.png`;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

// SEO: Generate dynamic metadata for each blog post
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;

  // Try Supabase first, then mock data
  let title = 'Blog | Önce Özel Eğitim';
  let description = 'Özel eğitim ve terapi alanında uzman içerikler.';
  let imageUrl = `${BASE_URL}/og-image.png`;

  const dbPost = await getPostFromSupabase(slug, locale);
  if (dbPost) {
    title = dbPost.title;
    description = dbPost.summary || description;
    imageUrl = dbPost.cover_url || imageUrl;
  } else {
    const template = ALL_TEMPLATES.find(t => t.slug === slug);
    if (template) {
      title = (template as any)[`title_${locale}`] || template.title_tr || title;
      description = (template as any)[`summary_${locale}`] || template.summary_tr || description;
      imageUrl = template.cover_url || imageUrl;
    } else {
      const mockPostGroup = MOCK_BLOGS_DETAIL[slug];
      if (mockPostGroup) {
        const mockPost = mockPostGroup[locale] || mockPostGroup['tr'];
        if (mockPost) {
          title = mockPost.title;
          description = mockPost.summary || description;
          imageUrl = mockPost.cover_url || imageUrl;
        }
      }
    }
  }

  // Truncate description to 160 chars
  if (description.length > 160) {
    description = description.substring(0, 157) + '...';
  }

  const fullTitle = `${title} | Önce Özel Eğitim`;
  const path = `/blog/${slug}`;
  const absoluteImageUrl = toAbsoluteUrl(imageUrl);

  return {
    title: fullTitle,
    description,
    alternates: {
      canonical: `${BASE_URL}/${locale}${path}`,
      languages: {
        'tr': `${BASE_URL}/tr${path}`,
        'en': `${BASE_URL}/en${path}`,
        'de': `${BASE_URL}/de${path}`,
        'ru': `${BASE_URL}/ru${path}`,
        'x-default': `${BASE_URL}/tr${path}`,
      },
    },
    openGraph: {
      title: fullTitle,
      description,
      url: `${BASE_URL}/${locale}${path}`,
      siteName: 'Önce Özel Eğitim',
      images: [{ url: absoluteImageUrl, width: 1200, height: 630, alt: title }],
      locale: locale === 'tr' ? 'tr_TR' : locale === 'en' ? 'en_US' : locale === 'de' ? 'de_DE' : 'ru_RU',
      type: 'article',
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [absoluteImageUrl],
    },
  };
}

function formatDate(dateStr: string, locale: string) {
  return new Date(dateStr).toLocaleDateString(
    locale === 'tr' ? 'tr-TR' : locale === 'de' ? 'de-DE' : locale === 'ru' ? 'ru-RU' : 'en-US',
    { year: 'numeric', month: 'long', day: 'numeric' }
  );
}

// Locale-aware CTA texts
const ctaTexts: Record<string, { heading: string; paragraph: string }> = {
  tr: {
    heading: 'Çocuğunuzun Gelişimi İçin Danışın',
    paragraph: 'Alanında uzman eğitmenlerimiz ve psikologlarımızla çocuğunuzun gelişim ihtiyaçlarını ücretsiz değerlendirelim. Sorularınız için bizimle iletişime geçebilirsiniz.',
  },
  en: {
    heading: "Consult for Your Child's Development",
    paragraph: "Let us evaluate your child's developmental needs free of charge with our expert instructors and psychologists. You can contact us for any questions.",
  },
  de: {
    heading: 'Beratung für die Entwicklung Ihres Kindes',
    paragraph: 'Lassen Sie uns die Entwicklungsbedürfnisse Ihres Kindes mit unseren Fachkräften kostenlos bewerten. Kontaktieren Sie uns gerne bei Fragen.',
  },
  ru: {
    heading: 'Проконсультируйтесь о развитии вашего ребенка',
    paragraph: 'Позвольте нашим специалистам бесплатно оценить потребности развития вашего ребенка. Свяжитесь с нами по любым вопросам.',
  },
};

export default async function BlogPostDetailPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('Blog');
  const tContact = await getTranslations('Iletisim');

  // 1. Try to fetch from Supabase
  let post: BlogPostDetail | null = null;
  const dbPost = await getPostFromSupabase(slug, locale);

  if (dbPost) {
    // Convert DB structure to BlogPostDetail
    post = {
      id: dbPost.id,
      title: dbPost.title,
      slug: dbPost.slug,
      summary: dbPost.summary || '',
      cover_url: dbPost.cover_url || 'https://images.unsplash.com/photo-1540479859555-17af45c78602?auto=format&fit=crop&w=1200&q=80',
      created_at: dbPost.created_at,
      sections: [],
      content_html: dbPost.content
    };
  } else {
    // 2. Check ALL_TEMPLATES
    const template = ALL_TEMPLATES.find(t => t.slug === slug);
    if (template) {
      post = {
        id: template.slug,
        title: (template as any)[`title_${locale}`] || template.title_tr || '',
        slug: template.slug,
        summary: (template as any)[`summary_${locale}`] || template.summary_tr || '',
        cover_url: template.cover_url,
        created_at: template.created_at || '2026-10-14T00:00:00.000Z',
        sections: [],
        content_html: (template as any)[`content_${locale}`] || template.content_tr || '',
      };
    } else {
      // 3. Fallback to Local Mock Data
      const mockPostGroup = MOCK_BLOGS_DETAIL[slug];
      if (mockPostGroup) {
        // Find translated version or fallback to default 'tr'
        post = mockPostGroup[locale] || mockPostGroup['tr'];
      }
    }
  }

  // If no post exists in DB or mock, return 404
  if (!post) {
    notFound();
  }

  // BlogPosting JSON-LD Schema for SEO
  const blogPostingSchema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    'headline': post.title,
    'description': post.summary,
    'image': toAbsoluteUrl(post.cover_url),
    'datePublished': post.created_at,
    'inLanguage': locale,
    'author': {
      '@type': 'Organization',
      'name': 'Önce Özel Eğitim',
      'url': 'https://onceozelegitim.com',
    },
    'publisher': {
      '@type': 'Organization',
      'name': 'Önce Özel Eğitim',
      'logo': {
        '@type': 'ImageObject',
        'url': 'https://onceozelegitim.com/logo.png',
      },
    },
    'mainEntityOfPage': {
      '@type': 'WebPage',
      '@id': `${BASE_URL}/${locale}/blog/${slug}`,
    },
  };

  const cta = ctaTexts[locale] || ctaTexts.tr;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(blogPostingSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
              {
                "@type": "ListItem",
                "position": 1,
                "name": "Ana Sayfa",
                "item": "https://onceozelegitim.com"
              },
              {
                "@type": "ListItem",
                "position": 2,
                "name": t('pageTitle'),
                "item": `https://onceozelegitim.com/${locale}/blog`
              },
              {
                "@type": "ListItem",
                "position": 3,
                "name": post.title,
                "item": `https://onceozelegitim.com/${locale}/blog/${slug}`
              }
            ]
          })
        }}
      />
      <article className="min-h-screen bg-slate-50/50 pt-16 pb-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
          {/* Back Link */}
          <div className="mb-8">
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-[var(--color-primary)] transition-colors group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              {t('backToBlog')}
            </Link>
          </div>

          {/* Post Metadata Header */}
          <header className="mb-10 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-xs text-gray-400 mb-4 font-medium uppercase tracking-wide">
              <span className="flex items-center gap-1.5 bg-gray-100 text-gray-600 px-3 py-1 rounded-full">
                <Calendar className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
                {formatDate(post.created_at, locale)}
              </span>
              <span className="flex items-center gap-1.5 bg-gray-100 text-gray-600 px-3 py-1 rounded-full">
                <User className="w-3.5 h-3.5 text-[var(--color-secondary)]" />
                Önce Özel Eğitim
              </span>
            </div>

            <h1 className="text-3xl md:text-5xl font-extrabold text-[var(--color-primary)] leading-tight mb-6">
              {post.title}
            </h1>

            <p className="text-lg md:text-xl text-gray-500 leading-relaxed font-medium">
              {post.summary}
            </p>
          </header>

          {/* Cover Image */}
          <div className="relative w-full aspect-[21/9] rounded-3xl overflow-hidden shadow-lg border border-gray-100 mb-12 bg-gray-100">
            <Image
              src={post.cover_url}
              alt={post.title}
              fill
              priority
              className="object-cover"
              sizes="(max-width: 1200px) 100vw, 1200px"
            />
          </div>

          {/* Post Content */}
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 md:p-12 mb-12">
            {post.content_html ? (
              <div 
                className="space-y-6 text-gray-700 leading-relaxed text-lg [&>h1]:text-3xl [&>h1]:font-extrabold [&>h1]:text-[var(--color-primary)] [&>h1]:mt-8 [&>h1]:mb-4 [&>h2]:text-2xl [&>h2]:font-bold [&>h2]:text-[var(--color-primary)] [&>h2]:mt-8 [&>h2]:mb-4 [&>h3]:text-xl [&>h3]:font-bold [&>h3]:text-[var(--color-primary)] [&>h3]:mt-6 [&>h3]:mb-3 [&>p]:mb-4 [&>ul]:list-disc [&>ul]:pl-6 [&>ul]:mb-4 [&>ul>li]:mb-2 [&>ol]:list-decimal [&>ol]:pl-6 [&>ol]:mb-4 [&>ol>li]:mb-2 [&>blockquote]:border-l-4 [&>blockquote]:border-[var(--color-secondary)] [&>blockquote]:bg-slate-50 [&>blockquote]:pl-5 [&>blockquote]:pr-4 [&>blockquote]:py-3 [&>blockquote]:my-6 [&>blockquote]:rounded-r-2xl [&>blockquote]:italic [&>blockquote]:text-slate-700 [&>a]:text-[var(--color-secondary)] [&>a]:underline [&>strong]:font-bold [&>b]:font-bold [&>em]:italic"
                dangerouslySetInnerHTML={{ __html: post.content_html }} 
              />
            ) : (
              <div className="space-y-6 text-gray-700 leading-relaxed text-lg">
                {post.sections.map((section, idx) => {
                  if (section.type === 'heading' && section.text) {
                    return (
                      <h2
                        key={idx}
                        className="text-2xl md:text-3xl font-extrabold text-[var(--color-primary)] pt-4 pb-2 border-b border-gray-100"
                      >
                        {section.text}
                      </h2>
                    );
                  }
                  if (section.type === 'list' && section.items) {
                    return (
                      <ul key={idx} className="list-disc pl-6 space-y-3 my-4 text-gray-600">
                        {section.items.map((item, itemIdx) => (
                          <li key={itemIdx}>{item}</li>
                        ))}
                      </ul>
                    );
                  }
                  if (section.type === 'paragraph' && section.text) {
                    return (
                      <p key={idx} className="text-gray-600">
                        {section.text}
                      </p>
                    );
                  }
                  return null;
                })}
              </div>
            )}
          </div>

          {/* Expert Author CTA */}
          <div className="bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-primary)]/90 text-white rounded-3xl p-8 md:p-12 shadow-xl relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,_var(--tw-gradient-stops))] from-[var(--color-secondary)]/20 via-transparent to-transparent pointer-events-none"></div>
            <div className="relative z-10 max-w-2xl">
              <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center mb-6">
                <BookOpen className="w-6 h-6 text-[var(--color-secondary)]" />
              </div>
              <h3 className="text-2xl md:text-3xl font-bold mb-4">
                {cta.heading}
              </h3>
              <p className="text-white/80 leading-relaxed mb-6">
                {cta.paragraph}
              </p>
              {(() => {
                const waText = encodeURIComponent(
                  locale === 'tr'
                    ? `Merhaba, web sitenizdeki "${post.title}" başlıklı yazınızı okudum. Çocuğum için ücretsiz değerlendirme ve detaylı bilgi alabilir miyim?`
                    : locale === 'de'
                    ? `Hallo, ich habe Ihren Artikel "${post.title}" gelesen. Kann ich weitere Informationen und eine kostenlose Erstberatung für mein Kind erhalten?`
                    : locale === 'ru'
                    ? `Здравствуйте, я прочитал(а) вашу статью «${post.title}». Могу ли я получить подробную информацию и записаться на бесплатную консультацию для ребёнка?`
                    : `Hello, I read your article "${post.title}". Could I get more information and schedule a free evaluation for my child?`
                );
                const waUrl = `https://wa.me/905535575515?text=${waText}`;
                const btnLabel = 
                  locale === 'tr' ? 'WhatsApp ile Danışın' :
                  locale === 'de' ? 'Über WhatsApp kontaktieren' :
                  locale === 'ru' ? 'Написать в WhatsApp' :
                  'Consult via WhatsApp';

                return (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2.5 bg-[#25D366] hover:bg-[#20ba5a] text-white font-bold px-7 py-3.5 rounded-2xl transition-all duration-300 shadow-lg hover:shadow-xl hover:scale-105 cursor-pointer"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 32 32"
                      width="20"
                      height="20"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M16.003 2C8.28 2 2 8.278 2 15.998c0 2.478.66 4.8 1.81 6.814L2 30l7.393-1.781A13.944 13.944 0 0016.003 30C23.722 30 30 23.722 30 16.003 30 8.28 23.722 2 16.003 2zm0 25.545a11.534 11.534 0 01-5.874-1.607l-.42-.25-4.388 1.057 1.09-4.274-.278-.44A11.501 11.501 0 014.455 16c0-6.373 5.179-11.545 11.548-11.545 6.37 0 11.543 5.172 11.543 11.545 0 6.37-5.172 11.545-11.543 11.545zm6.354-8.646c-.348-.173-2.059-1.014-2.379-1.13-.318-.115-.55-.172-.78.173-.232.347-.896 1.13-1.099 1.363-.202.231-.404.26-.752.087-.348-.174-1.47-.542-2.799-1.726-1.034-.923-1.733-2.062-1.936-2.41-.203-.348-.022-.536.152-.709.156-.155.348-.404.521-.607.173-.202.23-.347.348-.578.115-.232.057-.434-.029-.607-.087-.172-.78-1.878-1.069-2.572-.282-.675-.567-.584-.78-.595l-.665-.011c-.231 0-.607.087-.925.434-.318.347-1.212 1.184-1.212 2.888 0 1.705 1.241 3.352 1.414 3.584.173.231 2.443 3.73 5.918 5.23.827.357 1.47.571 1.973.731.829.264 1.583.227 2.179.138.664-.1 2.059-.842 2.349-1.657.29-.815.29-1.514.203-1.657-.086-.144-.318-.23-.666-.405z"/>
                    </svg>
                    <span>{btnLabel}</span>
                  </a>
                );
              })()}
            </div>
          </div>

        </div>
      </article>
    </>
  );
}
