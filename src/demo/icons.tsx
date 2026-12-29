// The page's few icons, drawn in the text's colour. Each stands beside words, so none is announced.

export const PlayIcon = () => (
  <svg className="icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
    <path d="M3 1.5v13L14.5 8z" />
  </svg>
);

export const StopIcon = () => (
  <svg className="icon" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
    <path d="M2 2h12v12H2z" />
  </svg>
);

export const PlugIcon = () => (
  <svg className="icon" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 2v4M13 2v4M4.5 6h11v3.5a5.5 5.5 0 0 1-11 0zM10 15v3.5" />
  </svg>
);

export const GoIcon = () => (
  <svg className="icon" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6"
    aria-hidden="true">
    <path d="M1.5 10h16M10.5 3l7 7-7 7" />
  </svg>
);

const PLANE = 'M22 12c0-.9-.9-1.6-2-1.6h-5.2L9.6 3H7.4l2.6 7.4H5.6L3.8 8H2.2l1 4-1 4h1.6l1.8-2.4H10L7.4 21h2.2l5.2-7.4H20'
  + 'c1.1 0 2-.7 2-1.6z';

// The line painted on the apron from one airport to the other, and the aircraft on it.
export const TaxiLine = () => (
  <span className="way" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="currentColor"><path d={PLANE} /></svg>
  </span>
);

const PICTURES = {
  flight: <path d={PLANE} fill="currentColor" stroke="none" transform="rotate(-40 12 12)" />,
  passenger: <g fill="currentColor" stroke="none">
    <circle cx="12" cy="6.4" r="3.6" /><path d="M4.8 21v-2.6c0-3.7 3-5.9 7.2-5.9s7.2 2.2 7.2 5.9V21z" /></g>,
  late: <><circle cx="12" cy="12" r="8.6" /><path d="M12 6.8v5.4l3.7 2.3" /></>,
  own: <><rect x="4.6" y="10.6" width="14.8" height="10" rx="1.6" fill="currentColor" />
    <path d="M8 10V7.4a4 4 0 0 1 8 0V10" /></>,
};

// The pictogram signs of an airport, one for each part of the claim.
export const Pictogram = ({ of }: { of: keyof typeof PICTURES }) => (
  <svg className="pictogram" data-of={of} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"
    aria-hidden="true">{PICTURES[of]}</svg>
);
