import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

/** Mini « render » sans Testing Library : react-dom/client + act + jsdom. */
export function render(ui: ReactElement): { container: HTMLDivElement; root: Root; unmount: () => void } {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
        root.render(ui);
    });
    return {
        container,
        root,
        unmount: () => {
            act(() => root.unmount());
            container.remove();
        },
    };
}
