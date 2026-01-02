const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://master-business-os.onrender.com';

export const api = {
    get: async (path: string) => {
        const res = await fetch(`${API_BASE}${path}`);
        if (!res.ok) throw new Error(`GET ${path} failed`);
        return res.json();
    },
    post: async (path: string, data: any) => {
        const res = await fetch(`${API_BASE}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        return { ok: res.ok, data: await res.json() };
    },
    put: async (path: string, data: any) => {
        const res = await fetch(`${API_BASE}${path}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        return { ok: res.ok, data: await res.json() };
    }
};
