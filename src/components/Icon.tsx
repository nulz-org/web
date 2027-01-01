const shapes = {
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />,
  down: <path d="m6 9 6 6 6-6" />,
  arrow: <path d="M12 3v18m-7-7 7 7 7-7" />,
  external: <path d="M5 19 19 5M6 5h13v13" />,
  play: <path d="M6 4v16l13-8z" fill="currentColor" />,
  pause: <path d="M7 4v16M17 4v16" strokeWidth="5" />,
  graph: <path d="M2 13h5l3-9 4 16 3-10 2 3h3" />,
  grid: <path d="M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18" />,
  copy: (
    <>
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>
  ),
  check: <path d="m5 13 4 4L19 7" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  qr: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zm4 4h3v3h-3zm0-4h3m-7 7h3" />
    </>
  ),
  github: (
    <path
      stroke="none"
      fill="currentColor"
      d="M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.11.8-.25.8-.56v-2.16c-3.26.7-3.95-1.4-3.95-1.4-.53-1.36-1.3-1.72-1.3-1.72-1.07-.73.08-.72.08-.72 1.18.08 1.8 1.21 1.8 1.21 1.05 1.8 2.75 1.28 3.42.98.11-.76.4-1.28.75-1.58-2.6-.3-5.33-1.3-5.33-5.78 0-1.28.46-2.32 1.2-3.14-.12-.3-.52-1.49.12-3.1 0 0 .98-.32 3.2 1.2 1.87-.53 3.9-.53 5.8 0 2.2-1.52 3.2-1.2 3.2-1.2.64 1.61.24 2.8.12 3.1.75.82 1.2 1.86 1.2 3.14 0 4.49-2.74 5.48-5.35 5.77.42.36.8 1.08.8 2.18v3.23c0 .31.22.68.81.56A11.6 11.6 0 0 0 12 .7Z"
    />
  ),
}

export function Icon({ name, size = 16 }: { name: keyof typeof shapes; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes[name]}
    </svg>
  )
}
