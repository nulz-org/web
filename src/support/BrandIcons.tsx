import type { CryptoAddress, SupportProvider } from './config'

export function ProviderLogo({
  provider,
  size = 20,
}: {
  provider: SupportProvider
  size?: number
}) {
  switch (provider) {
    case 'lava':
      return (
        <svg
          aria-hidden="true"
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect width="24" height="24" rx="5.5" fill="#F638DC" />
          <path
            d="M4.2 5.4h1.1c1.3 0 2.1.6 2.5 1.7.3.7.4 1.6.4 2.7v2.4H6.1V9.7c0-.7-.1-1.2-.3-1.6-.2-.4-.6-.6-1.1-.6h-.5V5.4Z"
            fill="#ffffff"
          />
          <path
            d="M6.8 13.7c.4 1.5 1.2 2.3 2.7 2.7-1.5.4-2.3 1.2-2.7 2.7-.4-1.5-1.2-2.3-2.7-2.7 1.5-.4 2.3-1.2 2.7-2.7Z"
            fill="#ffffff"
          />
          <path
            d="M19.2 16.2c-.9 0-.9-.6-.9-1.4v-3.5c0-1.4-.4-2.4-1.1-3-.7-.6-1.7-.9-2.9-.9-1.8 0-3.3.9-3.9 2.9h2.1c.2-.9.8-1.4 1.8-1.4 1.2 0 1.8.6 1.8 1.9v.7h-2.5c-2.4 0-3.8 1-3.8 2.8 0 1.7 1.3 2.8 3.5 2.8 1.2 0 2.2-.4 2.9-1.2.3.7.9 1.1 2 1.1h1.3v-1.8h-.3Zm-3.1-1.1c-.4.7-1.1 1.1-2.1 1.1-1.1 0-1.8-.5-1.8-1.3 0-.9.7-1.3 1.9-1.3h2.3c0 .6-.1 1.1-.3 1.5Z"
            fill="#ffffff"
          />
        </svg>
      )
    case 'cloudtips':
      return (
        <svg
          aria-hidden="true"
          width={size}
          height={size}
          viewBox="29 14.5 44.2 44"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="51.1" cy="36.5" r="22.1" fill="#6496DC" />
          <path
            d="M46.349 42.65L60.658 28.403a3.78 3.78 0 0 1 5.389 0 3.78 3.78 0 0 1 0 5.366L57.14 42.65a7.63 7.63 0 0 1-10.791 0Z"
            fill="#0d0f13"
          />
          <path
            d="M55.842 30.35 41.533 44.597a3.78 3.78 0 0 1-5.389 0 3.78 3.78 0 0 1 0-5.366l8.907-8.881a7.63 7.63 0 0 1 10.791 0Z"
            fill="#0d0f13"
          />
        </svg>
      )
    case 'boosty':
      return (
        <svg
          aria-hidden="true"
          width={size}
          height={size}
          viewBox="0 0 36 40"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M9.5 0 2.7 23.89l-.24.84C.12 32.95 2.79 39.89 12.3 40c1.22-3.12 2.9-7.42 5.05-12.9H12.2l5.52-19.56.05-.13L19.88 0H9.5Zm15.37 21.6L12.34 40h.19c9.26 0 18.78-6.98 21.13-15.27 2.19-7.7-1.53-14.07-9.48-14.92L19.55 21.6h5.32Z"
            fill="#F15E2C"
          />
        </svg>
      )
  }
}

export function CryptoLogo({
  network,
  size = 22,
}: {
  network: CryptoAddress['id']
  size?: number
}) {
  switch (network) {
    case 'evm':
      return (
        <svg
          aria-hidden="true"
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="12" cy="12" r="11" fill="#627EEA" fillOpacity="0.16" />
          <path d="M12 3.8v6.1l5.1 2.3L12 3.8Z" fill="#A5B4FC" />
          <path d="M12 3.8 6.9 12.2 12 9.9V3.8Z" fill="#E0E7FF" />
          <path d="M12 16v4.2l5.1-7L12 16Z" fill="#818CF8" />
          <path d="M12 20.2V16l-5.1-2.8 5.1 7Z" fill="#C7D2FE" />
          <path d="m12 15 5.1-2.8L12 9.9V15Z" fill="#6366F1" />
          <path d="M6.9 12.2 12 15V9.9l-5.1 2.3Z" fill="#A5B4FC" />
        </svg>
      )
    case 'tron':
      return (
        <svg
          aria-hidden="true"
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="12" cy="12" r="11" fill="#EF0027" fillOpacity="0.15" />
          <path
            d="m5.5 6.2 6.3 12.7 7.1-8.7-2.6-2.4-10.8-1.6Z"
            stroke="#FF3B4E"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="m5.5 6.2 7.2 4.9 3.6-3.3M12.7 11.1l-.9 7.8M12.7 11.1l6.2-.9"
            stroke="#FF3B4E"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'ton':
      return (
        <svg
          aria-hidden="true"
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="12" cy="12" r="11" fill="#0098EA" fillOpacity="0.18" />
          <path
            d="M7.3 7.5h9.4c1.1 0 1.8 1.2 1.2 2.2l-5.1 8.8c-.4.6-1.2.6-1.6 0L6.1 9.7c-.6-1 .1-2.2 1.2-2.2Z"
            stroke="#29B6F6"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M12 7.7v11" stroke="#29B6F6" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )
    case 'btc':
      return (
        <svg
          aria-hidden="true"
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="12" cy="12" r="11" fill="#F7931A" fillOpacity="0.18" />
          <path
            d="M10.5 6.2v1.6m2.4-1.6v1.6m-2.4 8.4v1.6m2.4-1.6v1.6M8.7 7.8h4.5a2.1 2.1 0 0 1 0 4.2H8.7m0-4.2v8.4m0-4.2h5a2.2 2.2 0 0 1 0 4.4H8.7"
            stroke="#F7931A"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
  }
}
