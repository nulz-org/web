const studioIcons = {
  plug: (
    <>
      <path d="M12 22v-5" />
      <path d="M9 8V2" />
      <path d="M15 8V2" />
      <path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z" />
    </>
  ),
  plugOff: (
    <>
      <path d="M9 8V2" />
      <path d="M15 8V2" />
      <path d="M6 8h2.5" />
      <path d="M13 8h5v5a4 4 0 0 1-.8 2.4" />
      <path d="M14.5 17H10a4 4 0 0 1-4-4V8" />
      <path d="M12 22v-5" />
      <path d="M3 3l18 18" />
    </>
  ),
  rec: <circle cx="12" cy="12" r="5.2" fill="currentColor" stroke="none" />,
  mark: <path d="M6 3h12v18l-6-4.5L6 21V3z" />,
  replay: (
    <>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6" />
      <polygon points="10,11.5 16,15 10,18.5" fill="currentColor" stroke="none" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </>
  ),
  channels: <path d="M3 4h18v16H3z M9 4v16 M12 9h6 M12 13h6 M12 17h4" />,
  chip: <path d="M5 5h14v14H5z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3" />,
  folderOpen: (
    <>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H3z" />
      <path d="M3 10h18l-1.4 8.5a1.5 1.5 0 0 1-1.5 1.5H5.9a1.5 1.5 0 0 1-1.5-1.5z" />
    </>
  ),
  compare: (
    <>
      <path d="M16 3l4 4-4 4" />
      <path d="M20 7H9" />
      <path d="M8 21l-4-4 4-4" />
      <path d="M4 17h11" />
    </>
  ),
  exportUp: (
    <>
      <path d="M12 15V3" />
      <path d="M7 8l5-5 5 5" />
      <path d="M4 17v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
    </>
  ),
  diff: (
    <>
      <path d="M12 4v8" />
      <path d="M8 8h8" />
      <path d="M8 18h8" />
    </>
  ),
  defs: (
    <>
      <path d="M4 4h11l5 5v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
      <path d="M14 4v5h5" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4" />
      <circle cx="12" cy="8" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  grid3d: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <path d="M3 9.5h18" />
      <path d="M3 14.5h18" />
      <path d="M9 4v16" />
      <path d="M15 4v16" />
    </>
  ),
  curve2d: (
    <>
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <path d="M6 16c3-1 4-8 7-8s4 4 7 2" />
    </>
  ),
  param: (
    <>
      <path d="M4 7h16" />
      <circle cx="9" cy="7" r="2.2" fill="currentColor" />
      <path d="M4 17h16" />
      <circle cx="15" cy="17" r="2.2" fill="currentColor" />
    </>
  ),
  health: <path d="M3 19v-4m5 4v-8m5 8V7m5 12V3" />,
  loop: (
    <>
      <path d="M17 2l4 4-4 4" />
      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <path d="M7 22l-4-4 4-4" />
      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </>
  ),
  events: (
    <>
      <path d="M9 6h11" />
      <path d="M9 12h11" />
      <path d="M9 18h11" />
      <circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  sparkle: <path d="M12 3.5l2.2 6.3L20.5 12l-6.3 2.2L12 20.5l-2.2-6.3L3.5 12l6.3-2.2z" />,
  crosshair: (
    <>
      <circle cx="12" cy="12" r="6" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  camera: (
    <>
      <path d="M4 7h3l1.6-2h6.8L17 7h3a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 4 7z" />
      <circle cx="12" cy="13.2" r="3.4" />
    </>
  ),
  paperclip: (
    <path d="M21.4 11.1l-8.5 8.5a5 5 0 0 1-7.1-7.1l9.2-9.2a3.3 3.3 0 0 1 4.7 4.7l-9.2 9.2a1.7 1.7 0 0 1-2.4-2.4l8.5-8.5" />
  ),
  send: (
    <>
      <path d="M21 3L10 14" />
      <path d="M21 3l-7 18-4-7-7-4z" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M5 5l14 14M19 5L5 19" />,
  down: <path d="M6 9l6 6 6-6" />,
  right: <path d="M9 6l6 6-6 6" />,
  pin: <path d="M9 4h6l-1 5 3 3v1H7v-1l3-3-1-5zm3 9v7" />,
  ellipsis: (
    <>
      <circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
}

export type StudioIconName = keyof typeof studioIcons

export function StudioIcon({ name, size = 12 }: { name: StudioIconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {studioIcons[name]}
    </svg>
  )
}
