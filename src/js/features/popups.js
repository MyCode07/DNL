import { createScope } from '../core/lifecycle.js';
import { getFocusableElements } from '../utils/focus.js';

/** One active modal, delegated triggers, keyboard dismissal and restored focus. */
export function initPopups(root) {
    const scope = createScope();
    const popups = [...root.querySelectorAll('.popup')];
    const panels = new Map(
        popups.map((popup) => [popup, popup.querySelector('.popup-panel') || popup]),
    );
    const view = root.defaultView;
    const viewport = view?.visualViewport;
    const isIPhone = /\biPhone\b/.test(view?.navigator.userAgent);
    const isAndroid = /\bAndroid\b/.test(view?.navigator.userAgent);
    const wrap = isIPhone ? root.getElementById('popups-wrap') : null;
    const cover = wrap?.querySelector('.popup-toolbar-cover');
    let active;
    let opener;
    let opening;
    const pendingCloses = new Map();

    function positionCover(popup) {
        cover.style.setProperty('--popup-viewport-top', `${-wrap.getBoundingClientRect().top}px`);
        cover.style.setProperty('--popup-viewport-height', `${popup.offsetHeight}px`);
    }

    function afterClose(popup, done) {
        const animations = popup.getAnimations();
        if (cover) animations.push(...cover.getAnimations());
        if (!animations.length) {
            done();
            return;
        }
        const finish = () => {
            if (pendingCloses.get(popup) !== finish) return;
            pendingCloses.delete(popup);
            done();
        };
        pendingCloses.set(popup, finish);
        Promise.allSettled(animations.map((animation) => animation.finished)).then(finish);
    }

    for (const popup of popups) {
        scope.on(popup, 'cancel', (event) => {
            // The file picker also emits a bubbling cancel event.
            if (event.target !== popup) return;
            event.preventDefault();
            if (active === popup) close();
        });
        scope.on(popup, 'close', () => {
            if (active === popup && !popup.open) close();
        });
    }

    function close({ restoreFocus = true } = {}) {
        if (!active) return;
        const activePopup = active;
        opening = undefined;
        if (cover) activePopup.classList.add('_closing');
        active.classList.remove('_backdrop');
        active.classList.remove('_open');
        active.inert = true;
        active.dispatchEvent(new CustomEvent('popup:close', { bubbles: true }));
        active = undefined;
        const previousOpener = opener;
        afterClose(activePopup, () => {
            activePopup.classList.remove('_closing');
            if (cover && !active && !pendingCloses.size) cover.hidden = true;
            activePopup.close();
            if (cover) activePopup.querySelector('.safari-toolbar-edge')?.remove();
            activePopup.inert = false;
            if (restoreFocus && !active && previousOpener?.isConnected) {
                previousOpener.focus({ preventScroll: true });
            }
        });
        opener = undefined;
    }

    function open(popup, trigger, replace = false) {
        if (active === popup) return;
        const previous = replace && active;
        if (previous) {
            // Keep the cover stationary and the original opener throughout the form/result swap.
            popup.classList.add('_open');
        } else {
            close({ restoreFocus: false });
            opener = trigger;
        }
        pendingCloses.delete(popup);
        active = popup;
        popup.inert = false;
        if (!popup.open) popup.showModal();
        if (previous) {
            previous.classList.remove('_open', '_backdrop');
            previous.close();
            previous.querySelector('.safari-toolbar-edge')?.remove();
            previous.dispatchEvent(new CustomEvent('popup:close', { bubbles: true }));
        }
        if (cover) {
            if (!popup.querySelector('.safari-toolbar-edge')) {
                const toolbar = root.createElement('div');
                toolbar.className = 'safari-toolbar-edge';
                toolbar.setAttribute('aria-hidden', 'true');
                popup.append(toolbar);
            }
            popup.classList.remove('_closing');
            cover.hidden = false;
            positionCover(popup);
            cover.getBoundingClientRect();
        }
        // Establish the initial position before the opening transition.
        popup.getBoundingClientRect();
        popup.classList.add('_open');
        const currentOpening = Symbol();
        opening = currentOpening;
        const finishOpening = () => {
            if (opening === currentOpening && active === popup && popup.open) {
                popup.classList.add('_backdrop');
            }
        };
        const animations = popup.getAnimations();
        if (animations.length) {
            Promise.allSettled(animations.map((animation) => animation.finished)).then(
                finishOpening,
            );
        } else {
            finishOpening();
        }
        popup.dispatchEvent(new CustomEvent('popup:open', { bubbles: true }));
        (getFocusableElements(popup)[0] || popup).focus({ preventScroll: true });
    }

    if (cover) {
        const syncCover = () => {
            const popup = active || [...pendingCloses.keys()].at(-1);
            if (popup) positionCover(popup);
        };
        scope.on(view, 'resize', syncCover);
        scope.on(view, 'scroll', syncCover);
        if (viewport) scope.on(viewport, 'scroll', syncCover);

        const themeColor = root.querySelector('meta[name="theme-color"]');
        if (themeColor) {
            const pageColor = themeColor.content;
            const observer = new view.MutationObserver(() => {
                let color = pageColor;
                if (active?.classList.contains('_backdrop')) {
                    color = active.classList.contains('_result') ? '#000000' : '#ffffff';
                } else if (active || pendingCloses.size) {
                    return;
                }
                if (themeColor.content !== color) themeColor.content = color;
            });
            for (const popup of popups) {
                observer.observe(popup, { attributeFilter: ['class', 'open'] });
            }
            scope.add(() => {
                observer.disconnect();
                themeColor.content = pageColor;
            });
        }
    }

    if (viewport && (isIPhone || isAndroid)) {
        const keyboardProperty = isAndroid ? 'max-height' : '--popup-keyboard-inset';
        let frame;

        function updateKeyboardLayout() {
            frame = undefined;
            if (!active?.open) return;

            const panel = panels.get(active);
            if (panel === active) return;
            const field = root.activeElement;
            const editing =
                panel.contains(field) &&
                field.matches(
                    'textarea:not([readonly]), input:not([readonly]):is([type="text"], [type="email"], [type="tel"], [type="url"], [type="search"], [type="password"], [type="number"], :not([type]))',
                ) &&
                field.inputMode !== 'none';

            if (isAndroid) {
                const visibleBottom = Math.floor(viewport.offsetTop + viewport.height);
                const keyboardVisible =
                    viewport.scale === 1 && viewport.height + 1 < active.clientHeight;
                if (keyboardVisible && (editing || panel.style.maxHeight)) {
                    // Only the panel scrolls. Keep the dialog and its backdrop full-screen.
                    panel.style.maxHeight = `${Math.min(active.clientHeight, visibleBottom)}px`;
                } else {
                    panel.style.removeProperty(keyboardProperty);
                }
                return;
            }

            // Leave the focused field in the same layout while Safari pans to the caret.
            const inset = editing ? Math.max(0, active.clientHeight - viewport.height) : 0;
            if (inset) panel.style.setProperty(keyboardProperty, `${inset}px`);
            else panel.style.removeProperty(keyboardProperty);
        }

        function scheduleAdjustment() {
            if (active && frame === undefined) {
                frame = view.requestAnimationFrame(updateKeyboardLayout);
            }
        }

        scope.on(viewport, 'resize', scheduleAdjustment);
        if (isAndroid) scope.on(viewport, 'scroll', scheduleAdjustment);
        scope.on(root, 'focusin', scheduleAdjustment);
        scope.on(root, 'focusout', scheduleAdjustment);
        scope.on(root, 'popup:close', (event) => {
            panels.get(event.target)?.style.removeProperty(keyboardProperty);
        });
        scope.add(() => {
            view.cancelAnimationFrame(frame);
            panels.get(active)?.style.removeProperty(keyboardProperty);
        });
    }

    scope.on(root, 'popup:request-open', (event) => {
        if (!popups.includes(event.target)) return;
        open(event.target, event.detail.trigger, event.detail.replace);
    });
    scope.on(root, 'popup:request-close', (event) => {
        if (event.target === active) close();
    });
    scope.on(root, 'click', (event) => {
        if (!(event.target instanceof Element)) return;
        const trigger = event.target.closest('[data-open-popup]');
        if (trigger) {
            const popup = root.getElementById(trigger.dataset.openPopup);
            if (!popups.includes(popup)) return;
            event.preventDefault();
            open(popup, trigger);
            return;
        }
        if (!active) return;
        const closeButton = event.target.closest('.popup-close, [data-close-popup]');
        if ((closeButton && active.contains(closeButton)) || event.target === active) close();
    });
    scope.add(() => {
        close();
        for (const finish of pendingCloses.values()) finish();
    });
    return scope.destroy;
}
