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
                primary: 'var(--primary)',
                'primary-hover': 'var(--primary-hover)',
                'bg-app': 'var(--bg-app)',
                'bg-card': 'var(--bg-card)',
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
