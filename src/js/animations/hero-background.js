import { gsap, ScrollTrigger } from '../core/gsap.js';

// Zoom from the start of the metrics grid through the first two mobile rows.
export const HERO_BACKGROUND = {
    section: '.hero',
    background: '.hero__photo',
    grid: '.glass__grid',
    trigger: '.glass__grid-item',
    media: '(max-width: 767px) and (prefers-reduced-motion: no-preference)',
    smoothingMs: 115,
    minZoomMs: 400,
    targetWidthPercent: 200,
};

export function initHeroBackground(root) {
    const section = root.querySelector(HERO_BACKGROUND.section);
    const background = section?.querySelector(HERO_BACKGROUND.background);
    const grid = section?.querySelector(HERO_BACKGROUND.grid);
    const firstItem = grid?.querySelector(HERO_BACKGROUND.trigger);
    if (!background || !firstItem) return;

    const media = gsap.matchMedia();
    media.add(HERO_BACKGROUND.media, () => {
        const styles = root.defaultView.getComputedStyle(background);
        const widthPercent = parseFloat(styles.getPropertyValue('--photo-width'));
        const zoom = gsap.fromTo(
            background,
            { scale: 1 },
            {
                scale: HERO_BACKGROUND.targetWidthPercent / widthPercent,
                force3D: true,
                ease: 'none',
                paused: true,
            },
        );
        let rendering = false;
        const trigger = ScrollTrigger.create({
            trigger: section,
            start: 'top top',
            // Measure the two rows without the card's entrance translate or viewport height.
            end: () => `+=${firstItem.offsetTop + firstItem.offsetHeight - grid.offsetTop}`,
            onUpdate() {
                if (rendering) return;
                rendering = true;
                gsap.ticker.add(render);
            },
        });
        zoom.progress(trigger.progress);

        function render(time, deltaMs) {
            const current = zoom.progress();
            const remaining = trigger.progress - current;
            if (Math.abs(remaining) < 0.0001) {
                zoom.progress(trigger.progress);
                rendering = false;
                gsap.ticker.remove(render);
                return;
            }
            // Global lag smoothing is off for Lenis. Avoid catching up in one frame.
            const elapsed = Math.min(deltaMs, 32);
            const blend = 1 - Math.exp(-elapsed / HERO_BACKGROUND.smoothingMs);
            const limit = elapsed / HERO_BACKGROUND.minZoomMs;
            zoom.progress(current + gsap.utils.clamp(-limit, limit, remaining * blend));
        }
        return () => gsap.ticker.remove(render);
    });
    return () => media.revert();
}
