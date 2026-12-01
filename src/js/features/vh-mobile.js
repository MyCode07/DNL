import { createScope } from '../core/lifecycle.js';

export function initMobileVh(root, onChange) {
    const view = root.defaultView;
    if (!view || !root.querySelector('.hero')) return;

    const isTelegram = [
        'TelegramWebview',
        'TelegramWebviewProxy',
        'TelegramWebviewProxyProto',
    ].some((bridge) => typeof view[bridge] !== 'undefined');
    const { userAgent, maxTouchPoints } = view.navigator;
    const isMobile =
        /Android|iPhone|iPad|iPod/i.test(userAgent) ||
        (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
    if (!isTelegram || !isMobile) return;

    const scope = createScope();
    const style = root.documentElement.style;
    const property = '--mobile-vh';
    let rotationTimer;

    function updateHeight() {
        const { innerHeight, screen, visualViewport } = view;
        const visualHeight = visualViewport?.height || innerHeight;
        const height = screen.height - (visualHeight - innerHeight);
        if (!Number.isFinite(height) || height <= 0) return false;

        const value = `${height / 100}px`;
        if (style.getPropertyValue(property) === value) return false;
        style.setProperty(property, value);
        return true;
    }

    function onRotate() {
        view.clearTimeout(rotationTimer);
        rotationTimer = view.setTimeout(() => {
            if (updateHeight()) onChange();
        }, 100);
    }

    updateHeight();
    const orientation = view.screen.orientation;
    scope.on(orientation ?? view, orientation ? 'change' : 'orientationchange', onRotate);
    scope.add(() => {
        view.clearTimeout(rotationTimer);
        style.removeProperty(property);
    });
    return scope.destroy;
}
