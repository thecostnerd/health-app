import { h, useState, useEffect } from './react.js';
import { Icon, I } from './ui.js';
import * as db from './db.js';
export const TOUR_KEY = (pid) => 'tour:' + pid;
const STEPS = [
    ['', I.spark, 'Welcome to Chichay!', 'A 30-second look around. You can skip any time and replay it later from Me.'],
    ['.calcard', I.flame, 'Your day at a glance', 'Calories left today, your meal plan and your logging streak. Tap the card to open your food log.'],
    ['nav .fab', I.plus, 'Log anything', 'The + button logs food, water, weight and more, from any screen.'],
    ['nav .tb:nth-of-type(2)', I.book, 'Food log and meal plan', 'See what you ate, and plan meals ahead from your food library. Tick them off as you eat.'],
    ['nav .tb:nth-of-type(4)', I.chart, 'Trends', 'Food, steps, weight, your sleep score and stress over days or months.'],
    ['nav .tb:nth-of-type(5)', I.user, 'Me', 'Your targets, watch and scale connections, reminders and colours.'],
    ['', I.check, 'You’re all set', 'Start by logging your next meal with the + button.'],
];
export function Tour({ pid, onDone }) {
    const [i, setI] = useState(0);
    const [box, setBox] = useState(null);
    const [sel, ic, title, text] = STEPS[i];
    useEffect(() => { const el = sel ? document.querySelector(sel) : null; if (el) {
        el.scrollIntoView({ block: 'nearest' });
        const r = el.getBoundingClientRect();
        setBox({ l: r.left - 6, t: r.top - 6, w: r.width + 12, h: r.height + 12 });
    }
    else
        setBox(null); }, [i]);
    const done = async () => { await db.setMeta(TOUR_KEY(pid), 1); onDone(); };
    const below = box && box.t + box.h / 2 < window.innerHeight / 2;
    return h("div", { className: "tour", role: "dialog", "aria-modal": "true", "aria-label": "Quick tour" },
        box ? h("div", { className: "tourhole", style: { left: box.l, top: box.t, width: box.w, height: box.h } }) : h("div", { className: "tourdim" }),
        h("div", { className: 'tourcard' + (box ? (below ? ' below' : ' above') : ' mid'), style: box ? (below ? { top: box.t + box.h + 14 } : { bottom: window.innerHeight - box.t + 14 }) : {} },
            h("div", { className: "row", style: { gap: 12, alignItems: 'flex-start' } },
                h("span", { className: "touric" },
                    h(Icon, { d: ic, size: 20 })),
                h("div", { className: "f1" },
                    h("div", { className: "b", style: { fontSize: 17 } }, title),
                    h("div", { className: "sm", style: { marginTop: 4, lineHeight: 1.5 } }, text))),
            h("div", { className: "row between", style: { marginTop: 14 } },
                h("div", { className: "tourdots", "aria-label": 'Step ' + (i + 1) + ' of ' + STEPS.length }, STEPS.map((_, k) => h("i", { key: k, className: k === i ? 'on' : '' }))),
                h("div", { className: "row", style: { gap: 8 } },
                    i < STEPS.length - 1 ? h("button", { className: "tourskip", onClick: done }, "Skip") : null,
                    i > 0 && i < STEPS.length - 1 ? h("button", { className: "tourskip", onClick: () => setI(i - 1) }, "Back") : null,
                    h("button", { className: "tournext", onClick: () => (i < STEPS.length - 1 ? setI(i + 1) : done()) }, i === 0 ? 'Start' : i < STEPS.length - 1 ? 'Next' : 'Done')))));
}
