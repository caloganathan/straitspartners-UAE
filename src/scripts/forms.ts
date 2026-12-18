// Enquiry and resource forms. Progressive enhancement: without JavaScript the form still posts to /api/lead.
import { bindLeadForm } from './lib/lead';

for (const form of document.querySelectorAll<HTMLFormElement>('form[data-lead-form]')) {
  // Service pages link here as /contact/?service=data-migration: preselect it if it is a known option.
  const wanted = new URLSearchParams(location.search).get('service');
  const select = form.elements.namedItem('service');
  if (wanted && select instanceof HTMLSelectElement && [...select.options].some((o) => o.value === wanted)) select.value = wanted;
  bindLeadForm(form);
}
