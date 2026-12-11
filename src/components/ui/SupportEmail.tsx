import { site } from '@/data/site';

/** ICF support address as an email link. */
export function SupportEmail() {
  return (
    <a className="link-underline break-all" href={`mailto:${site.contact.supportEmail}`}>
      {site.contact.supportEmail}
    </a>
  );
}
