import { getCollection } from 'astro:content';
import { CLAIMS, SITE, abs } from '@/lib/site';

/** A plain-text summary for language models: who we are, what we do, and the canonical guides. Generated at build time. */
export async function GET() {
  const [articles, products, services] = await Promise.all([getCollection('articles'), getCollection('products'), getCollection('services')]);
  const line = (title: string, path: string, desc: string) => `- [${title}](${abs(path)}): ${desc}`;
  const body = `# ${SITE.name}

> ${SITE.description}

${SITE.legalName} delivers Zoho + AI solutions. It is a Zoho Authorised Partner, Zoho Finance Premium Partner and Zoho Creator Registered Partner, with offices in ${SITE.offices.join(', ')}, serving SME and mid-size clients in ${SITE.marketsText}. Quotes are given in three parts: Zoho licence, implementation and annual maintenance. Contact: WhatsApp ${SITE.phone.display}, or the enquiry form on the Contact page. Dubai correspondence address: ${SITE.addressLines.join(', ')}. Key pages are also published in Arabic under /ar/; consulting, training and project documents are delivered in English.

## Partner status
- Zoho Authorised Partner (Zoho's programme name: Zoho Authorized Partner)
- Zoho Finance Premium Partner
- Zoho Creator Registered Partner
${CLAIMS.c3Enabled ? `- ${CLAIMS.c3}\n` : ''}- Markets served: ${SITE.marketsText}

## Services
${services.sort((a, b) => a.data.order - b.data.order).map((s) => line(s.data.title, `/services/${s.id}/`, s.data.description)).join('\n')}

## Zoho products we implement
${products.sort((a, b) => a.data.order - b.data.order).map((p) => line(p.data.title, `/zoho-products/${p.id}/`, p.data.description)).join('\n')}

## Insights
${articles.sort((a, b) => b.data.date.getTime() - a.data.date.getTime()).map((a) => line(a.data.title, `/blogs/${a.id}/`, a.data.description)).join('\n')}

## Company
${line('Requirement finder', '/requirement-finder/', 'Seven questions, an instant suggested Zoho + AI plan')}
${line('Zoho + AI', '/zoho-ai/', 'Zia, AI agents, automation and AI apps on Zoho Creator')}
${line('Zoho partner in the UAE', '/zoho-partner-uae/', 'UAE VAT and e-invoicing readiness in Zoho Books, CRM, data migration, Zoho + AI')}
${line('Arabic site', '/ar/', 'Arabic versions of the home, services, UAE, about and contact pages')}
${line('About', '/about/', 'Who we are and how we work')}
${line('Contact', '/contact/', 'Enquiry form, WhatsApp and online booking')}
${line('Privacy policy', '/privacy-policy/', 'How personal data is handled')}

## بالعربية (Arabic)
${SITE.name} شريك معتمد لدى Zoho (زوهو) وشريك مميّز لدى Zoho للتطبيقات المالية، يقدّم حلول زوهو والذكاء الاصطناعي للشركات الصغيرة والمتوسطة في الإمارات ومنطقة الخليج، بما في ذلك تهيئة Zoho Books (زوهو بوكس) لضريبة القيمة المضافة والفوترة الإلكترونية في الإمارات. تُقدَّم الاستشارات والتدريب ووثائق المشروع باللغة الإنجليزية.
${line('الصفحة الرئيسية', '/ar/', 'شريك زوهو (Zoho) المعتمد في الإمارات')}
${line('خدمات زوهو', '/ar/services/', 'الاستشارات والتنفيذ ونقل البيانات والتدريب والدعم والتطوير')}
${line('شريك زوهو في الإمارات', '/ar/zoho-partner-uae/', 'Zoho Books لضريبة القيمة المضافة والفوترة الإلكترونية، ومراحل الإلزام')}
${line('عن الشركة', '/ar/about/', 'من نحن وكيف نعمل وماذا تعني شارات شراكتنا مع Zoho')}
${line('تواصلوا معنا', '/ar/contact/', 'نموذج الاستفسار وواتساب وحجز استشارة')}
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
