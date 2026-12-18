import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { ogImage } from '@/lib/og';

export async function getStaticPaths() {
  const [articles, products, services] = await Promise.all([getCollection('articles'), getCollection('products'), getCollection('services')]);
  const pages: { path: string; title: string; eyebrow: string }[] = [
    { path: 'index', title: 'Zoho + AI for UAE businesses, done right', eyebrow: 'Zoho Authorised Partner · Zoho Finance Premium Partner' },
    { path: 'about', title: 'About Straits Partners', eyebrow: 'Company' },
    { path: 'services', title: 'Zoho + AI services for the UAE and the Gulf', eyebrow: 'Services' },
    { path: 'zoho-products', title: 'Zoho products we implement and support', eyebrow: 'Zoho products' },
    { path: 'blogs', title: 'Zoho insights and guides', eyebrow: 'Insights' },
    { path: 'contact', title: 'Contact Straits Partners', eyebrow: 'Contact' },
    { path: 'free-n8n-workflows', title: 'Free n8n workflows for Zoho', eyebrow: 'Resources' },
    { path: 'privacy-policy', title: 'Privacy policy', eyebrow: 'Legal' },
    { path: 'requirement-finder', title: 'Find the Zoho + AI stack that fits your business', eyebrow: 'Requirement finder' },
    { path: 'zoho-ai', title: 'Zoho + AI for the UAE and the Gulf', eyebrow: 'Zoho + AI' },
    { path: 'editorial-policy', title: 'Editorial policy', eyebrow: 'Company' },
    { path: 'zoho-partner-uae', title: 'Zoho + AI partner in the UAE', eyebrow: 'UAE VAT and e-invoicing ready' },
    ...services.map((s) => ({ path: `services/${s.id}`, title: s.data.title, eyebrow: 'Service' })),
    ...products.map((p) => ({ path: `zoho-products/${p.id}`, title: `${p.data.title} implementation and support`, eyebrow: 'Zoho product' })),
    ...articles.map((a) => ({ path: `blogs/${a.id}`, title: a.data.title, eyebrow: 'Insight' })),
  ];
  return pages.map((p) => ({ params: { path: p.path }, props: p }));
}

export const GET: APIRoute = async ({ props }) => {
  const png = await ogImage(props.title, props.eyebrow);
  return new Response(png as unknown as BodyInit, { headers: { 'Content-Type': 'image/png' } });
};
