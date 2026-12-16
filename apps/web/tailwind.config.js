/** @type {import('tailwindcss').Config} */
const v = (name) => `var(--c-${name})`;

export default {
    content: ['./index.html', './src/**/*.{ts,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
    darkMode: ['class', '[data-dark="true"]'],
    theme: {
        extend: {
            colors: {
                bg: v('bg'),
                surface: v('surface'),
                'surface-2': v('surface-2'),
                ink: v('ink'),
                'ink-soft': v('ink-soft'),
                border: v('border'),
                primary: v('primary'),
                'primary-ink': v('primary-ink'),
                accent: v('accent'),
                'accent-ink': v('accent-ink'),
                success: v('success'),
                'success-ink': v('success-ink'),
                danger: v('danger'),
                'danger-ink': v('danger-ink'),
                warning: v('warning'),
                focus: v('focus'),
            },
            fontFamily: {
                display: ['ui-rounded', '"SF Pro Rounded"', '"Segoe UI Rounded"', '"Nunito"', '"Baloo 2"', 'system-ui', 'sans-serif'],
            },
            boxShadow: {
                pop: '0 5px 0 0 rgba(0,0,0,0.18)',
                card: '0 8px 24px -8px rgba(0,0,0,0.25)',
            },
            borderRadius: {
                '4xl': '2rem',
            },
        },
    },
    plugins: [],
};
