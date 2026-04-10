import type { DetailedHTMLProps, HTMLAttributes } from 'react';

// Minimal JSX typing for Google's <model-viewer> web component.
// We only declare the attributes we actually use; cast to any for advanced features.
declare global {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': DetailedHTMLProps<
        HTMLAttributes<HTMLElement> & {
          src?: string;
          alt?: string;
          poster?: string;
          'camera-controls'?: boolean | '';
          'auto-rotate'?: boolean | '';
          'shadow-intensity'?: string | number;
          'environment-image'?: string;
          exposure?: string | number;
          ar?: boolean | '';
          'ar-modes'?: string;
        },
        HTMLElement
      >;
    }
  }
}

export {};
