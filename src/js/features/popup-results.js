import { createScope } from '../core/lifecycle.js';
import { gsap } from '../core/gsap.js';

/** Share one result dialog between inline forms and modal forms. */
export function initPopupResults(root, media) {
    const dialog = root.getElementById('contact-form-result');
    if (!dialog) return;
    const scope = createScope();
    const panel = dialog.querySelector('.popup-panel');
    const results = [...dialog.querySelectorAll('[data-popup-result]')];
    const context = gsap.context(() => {}, dialog);
    let source;
    let fade;
    let timeline;

    function open(target, trigger, replace) {
        target.dispatchEvent(
            new CustomEvent('popup:request-open', { bubbles: true, detail: { trigger, replace } }),
        );
    }

    function restoreForm() {
        if (!fade) return;
        fade.revert();
        fade = undefined;
        source.querySelector('.form').inert = false;
    }

    function showResult({ detail: { result, popup, trigger } }) {
        const layer = results.find((item) => item.dataset.popupResult === result);
        if (!layer || fade || dialog.classList.contains('_open')) return;
        source = popup;
        const duration = media.reducedMotion.matches ? 0 : 0.35;

        function reveal() {
            context.revert();
            for (const item of results) {
                item.hidden = item !== layer;
                item.inert = true;
            }
            open(dialog, trigger, Boolean(popup));
            panel.scrollTop = 0;
            const content = layer.querySelector('.popup-result__content');
            const background = layer.querySelector('.popup-result__background');
            context.add(() => {
                timeline = gsap.timeline({
                    onComplete: () => {
                        layer.inert = false;
                        content.focus({ preventScroll: true });
                    },
                });
                timeline.fromTo(layer, { opacity: 0 }, { opacity: 1, duration });
                timeline.fromTo(
                    background,
                    { opacity: 0, scale: duration ? 1.06 : 1 },
                    { opacity: 1, scale: 1, duration: duration * 2.5, ease: 'power2.out' },
                    0,
                );
                timeline.fromTo(
                    content,
                    { opacity: 0, y: 20 },
                    { opacity: 1, y: 0, duration: duration * 1.5, ease: 'power2.out' },
                    popup ? duration : duration * 2,
                );
            });
        }

        if (!popup || !duration) {
            reveal();
            return;
        }
        const form = popup.querySelector('.form');
        form.inert = true;
        popup.querySelector('.popup-close').focus({ preventScroll: true });
        fade = gsap.to(form, {
            opacity: 0,
            y: -20,
            duration,
            ease: 'power2.in',
            onComplete: reveal,
        });
    }

    scope.on(dialog, 'popup:result', showResult);
    scope.on(root, 'popup:close', (event) => {
        if (event.target === source) restoreForm();
        if (event.target === dialog) {
            timeline?.kill();
            source = undefined;
        }
    });
    scope.on(dialog, 'click', (event) => {
        if (!event.target.closest('[data-popup-retry]')) return;
        const popup = source;
        if (!popup) {
            dialog.dispatchEvent(new CustomEvent('popup:request-close', { bubbles: true }));
            return;
        }
        open(popup, undefined, true);
        popup.querySelector('input:not([type="hidden"])')?.focus({ preventScroll: true });
    });
    scope.add(() => {
        restoreForm();
        context.revert();
        results.forEach((item) => {
            item.hidden = true;
            item.inert = false;
        });
    });
    return scope.destroy;
}
