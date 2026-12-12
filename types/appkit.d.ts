/// <reference types="react" />

// Declaraciones de los web components nativos de Reown AppKit
// Estos son Custom Elements (HTML nativos), no componentes React
declare namespace JSX {
  interface IntrinsicElements {
    'appkit-button': React.DetailedHTMLProps<
      React.HTMLAttributes<HTMLElement> & {
        label?: string;
        disabled?: boolean;
        balance?: 'show' | 'hide';
        size?: 'sm' | 'md';
        loadingLabel?: string;
      },
      HTMLElement
    >;
    'appkit-network-button': React.DetailedHTMLProps<
      React.HTMLAttributes<HTMLElement>,
      HTMLElement
    >;
    'appkit-account-button': React.DetailedHTMLProps<
      React.HTMLAttributes<HTMLElement> & {
        balance?: 'show' | 'hide';
      },
      HTMLElement
    >;
    'appkit-connect-button': React.DetailedHTMLProps<
      React.HTMLAttributes<HTMLElement> & {
        label?: string;
        loadingLabel?: string;
        size?: 'sm' | 'md';
      },
      HTMLElement
    >;
  }
}
