// Icons from the Figma "Customer" frame.

export const PencilIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
    <path d="M8.2 1.3l2.5 2.5-6.9 6.9H1.3V8.2l6.9-6.9z" stroke="#B7B7B7" strokeLinejoin="round" />
  </svg>
);

export const PhoneIcon = () => (
  <svg width="9" height="9" viewBox="0 0 24 24" fill="#000" aria-hidden="true">
    <path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z" />
  </svg>
);

export const MailIcon = () => (
  <svg width="12" height="10" viewBox="0 0 12 10" fill="none" aria-hidden="true">
    <path
      d="M1.5 1h9a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5v-7a.5.5 0 0 1 .5-.5zM1.2 1.4L6 5.4l4.8-4"
      stroke="#000"
      strokeLinejoin="round"
    />
  </svg>
);

/** Default profile picture: the design's line-drawn face. */
export const FaceIcon = () => (
  <svg
    width="50"
    height="50"
    viewBox="0 0 50 50"
    fill="none"
    stroke="#000"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="17.4" cy="20.7" r="3.1" />
    <path d="M30.4 19.8c.5-1.7 5-1.7 5.6 0" />
    <path d="M26.6 19.4l-3.4 9.4 3.6.3" />
    <path d="M34.6 28.6c1.4 4-1.4 7.8-6.4 7.6" />
  </svg>
);

const HomeGlyph = () => (
  <svg width="16" height="16" viewBox="0 0 18 18" fill="#FFF" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M15.9857 9.12766C15.9857 8.91021 16.162 8.73394 16.3794 8.73394C17.248 8.73394 17.6432 7.60018 16.9783 7.01585L9.25492 0.228208C8.90869 -0.0760695 8.40337 -0.0760692 8.05714 0.228208L0.333728 7.01585C-0.331159 7.60018 0.0640474 8.73394 0.932617 8.73394C1.29504 8.73394 1.44264 9.02774 1.44264 9.39017V16.4465C1.44264 16.9245 1.83019 17.3121 2.30825 17.3121H5.34717C5.82523 17.3121 6.21278 16.9245 6.21278 16.4465V13.2652C6.21278 11.8208 7.33271 10.6498 8.71419 10.6498C10.0957 10.6498 11.2156 11.8208 11.2156 13.2652V16.4465C11.2156 16.9245 11.6031 17.3121 12.0812 17.3121H15.1201C15.5982 17.3121 15.9857 16.9245 15.9857 16.4465V9.12766Z"
    />
  </svg>
);

const OfficeGlyph = () => (
  <svg width="17" height="14" viewBox="0 0 18 15" fill="#FFF" aria-hidden="true">
    <path d="M6.3 2V1.3C6.3.6 6.9 0 7.6 0h2.8c.7 0 1.3.6 1.3 1.3V2h4.6c.9 0 1.7.8 1.7 1.7v4.6c0 .9-.8 1.7-1.7 1.7H1.7C.8 10 0 9.2 0 8.3V3.7C0 2.8.8 2 1.7 2h4.6zm1.2 0h3V1.2h-3V2zM.5 10.6c.4.2.8.3 1.2.3h14.6c.4 0 .8-.1 1.2-.3v2.7c0 .8-.7 1.4-1.4 1.4H1.9c-.8 0-1.4-.6-1.4-1.4v-2.7z" />
  </svg>
);

const OtherGlyph = () => (
  <svg width="17" height="20" viewBox="0 0 21 25" fill="none" aria-hidden="true">
    <path
      d="M10.5 1C15.8078 1 20 5.02183 20 9.85059C19.9999 13.5835 17.5066 16.8224 13.9131 18.1123C13.4887 18.2647 13.1077 18.573 12.8877 19.0117L10.5 23.7744L8.1123 19.0117L8.02246 18.8535C7.79641 18.4984 7.45831 18.2457 7.08691 18.1123C3.49339 16.8224 1.00008 13.5835 1 9.85059C1 5.02183 5.19218 1 10.5 1Z"
      fill="#6D6D6D"
      stroke="#FFF"
      strokeWidth="1.8"
    />
  </svg>
);

/** Home / Office / anything else, by the address's "Save As" title. */
export function AddressIcon({ title }: { title: string | null }) {
  const kind = title?.trim().toLowerCase();
  return (
    <span
      className="d-flex align-items-center justify-content-center flex-shrink-0"
      style={{ width: 36, height: 36, background: '#454545', borderRadius: 4 }}
    >
      {kind === 'home' ? <HomeGlyph /> : kind === 'office' ? <OfficeGlyph /> : <OtherGlyph />}
    </span>
  );
}
