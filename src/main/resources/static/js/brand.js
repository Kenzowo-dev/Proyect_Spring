document.addEventListener("DOMContentLoaded", () => {
    // En Inicio y Nosotros, el enlace de cuenta refleja el estado de Angular.
    // Solo afecta la presentación: los permisos siguen verificándose en la API.
    const accountLink = document.querySelector('[data-public-account-link]');
    if (accountLink) {
        try {
            const saved = sessionStorage.getItem('panda-catalogo.session');
            const session = saved ? JSON.parse(saved) : null;
            if (typeof session?.accessToken === 'string'
                    && typeof session.expiresAt === 'number'
                    && session.expiresAt > Date.now()
                    && Array.isArray(session.roles)) {
                const admin = session.roles.includes('ROLE_ADMIN');
                accountLink.textContent = admin ? 'Panel administrativo' : 'Mi cuenta';
                accountLink.href = admin ? '/panel' : '/mi-cuenta';
            }
        } catch {
            // Sin sesión válida se conserva el enlace «Iniciar sesión».
        }
    }

    const revealItems = document.querySelectorAll(".reveal");

    if (!("IntersectionObserver" in window)) {
        revealItems.forEach((item) => item.classList.add("is-visible"));
        return;
    }

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("is-visible");
                    observer.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.16, rootMargin: "0px 0px -40px 0px" }
    );

    revealItems.forEach((item) => observer.observe(item));
});
