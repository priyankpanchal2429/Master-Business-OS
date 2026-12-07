/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                primary: 'rgb(var(--primary-rgb) / <alpha-value>)',
                'primary-hover': 'rgb(var(--primary-hover-rgb) / <alpha-value>)',
                'bg-app': 'var(--bg-app)',
                'bg-card': 'var(--bg-card)',
                showcase: {
                    from: 'var(--showcase-from)',
                    via: 'var(--showcase-via)',
                    to: 'var(--showcase-to)',
                    tile: 'var(--showcase-tile)',
                },
                dark: {
                    bg: '#181818',
                    card: '#282828',
                    hover: '#383838',
                    border: '#383838',
                    text: '#ffffff',
                    muted: '#a1a1aa'
                }
            },
            borderRadius: {
                DEFAULT: 'var(--radius)',
            }
        },
    },
    plugins: [],
}
