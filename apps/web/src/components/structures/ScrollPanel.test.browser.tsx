/*
Copyright 2026 Shane Jaroch

SPDX-License-Identifier: AGPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE in the repository root for full details.
*/

import React, { createRef } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ScrollPanel from "./ScrollPanel";

import "../../../res/css/structures/_RoomView.pcss";

const EVENT_COUNT = 500;
const PAGE_SIZE = 50;
const PANEL_HEIGHT = 365;

describe("ScrollPanel layout", () => {
    const hidden = new Set<number>();
    let host: HTMLElement;
    let root: Root;
    let panel: ScrollPanel;
    let loaded: number;
    let lastFill: number;

    // A timeline opened at the oldest events of a room, which loads newer ones a page at a time.
    const renderTimeline = (): void => {
        const ref = createRef<ScrollPanel>();
        const tiles = Array.from({ length: loaded }, (_, i) => i).filter((i) => !hidden.has(i));
        flushSync(() =>
            root.render(
                <ScrollPanel
                    ref={ref}
                    className="mx_RoomView_messagePanel"
                    stickyBottom={false}
                    onFillRequest={onFillRequest}
                >
                    {tiles.map((i) => (
                        <li key={i} data-scroll-tokens={`$${i}`} style={{ height: 40, flexShrink: 0 }} />
                    ))}
                </ScrollPanel>,
            ),
        );
        panel = ref.current!;
    };

    const onFillRequest = async (backwards: boolean): Promise<boolean> => {
        if (backwards || loaded >= EVENT_COUNT) return false;
        lastFill = performance.now();
        await new Promise((resolve) => setTimeout(resolve, 50));
        loaded += PAGE_SIZE;
        renderTimeline();
        return true;
    };

    const fillingToStop = (): Promise<void> =>
        vi.waitFor(() => expect(performance.now() - lastFill).toBeGreaterThan(300), { timeout: 10000 });

    // Scrolls now and again on the next frame, as TimelinePanel does when it opens a room at an event.
    const scrollTo = async (token: string): Promise<void> => {
        panel.scrollToToken(token, 0, 0.5);
        await new Promise(requestAnimationFrame);
        panel.scrollToToken(token, 0, 0.5);
        await fillingToStop();
    };

    const topOf = (selector: string): number => host.querySelector(selector)!.getBoundingClientRect().top;

    const expectOldestTileReachable = (): void => {
        host.querySelector(".mx_ScrollPanel")!.scrollTop = 0;
        expect(topOf("[data-scroll-tokens]")).toBeGreaterThanOrEqual(topOf(".mx_ScrollPanel"));
    };

    beforeEach(() => {
        hidden.clear();
        loaded = PAGE_SIZE;
        lastFill = performance.now();
        host = document.createElement("div");
        host.style.cssText = `display: flex; flex-direction: column; height: ${PANEL_HEIGHT}px; width: 800px`;
        document.body.append(host);
        root = createRoot(host);
    });

    afterEach(() => {
        root.unmount();
        host.remove();
    });

    it.each([
        ["one event", 1],
        ["most of the page", PAGE_SIZE - 4],
        ["the whole page", PAGE_SIZE],
    ])("does not load the whole room after scrolling to a hidden event, with %s hidden", async (_, hiddenCount) => {
        for (let i = 0; i < hiddenCount; i++) hidden.add(i);
        renderTimeline();
        await scrollTo("$0");

        expect(loaded).toBeLessThan(EVENT_COUNT);
        expectOldestTileReachable();
    });

    it("does not move when asked to scroll to a hidden event", async () => {
        hidden.add(0);
        renderTimeline();
        const lastTile = `[data-scroll-tokens="$${PAGE_SIZE - 1}"]`;
        const top = topOf(lastTile);
        await scrollTo("$0");

        expect(loaded).toBeGreaterThan(PAGE_SIZE);
        expect(Math.abs(topOf(lastTile) - top)).toBeLessThanOrEqual(1);
    });

    it("centres an event, and tracks another one when the one it tracks is hidden", async () => {
        renderTimeline();
        await scrollTo("$20");
        const offset = topOf(`[data-scroll-tokens="$20"]`) - topOf(".mx_ScrollPanel");
        expect(Math.abs(offset - PANEL_HEIGHT / 2)).toBeLessThanOrEqual(1);

        const tracked = panel.getScrollState().trackedScrollToken!;
        hidden.add(Number(tracked.slice(1)));
        renderTimeline();

        expect(host.querySelector(`[data-scroll-tokens="${tracked}"]`)).toBeNull();
        expect(
            host.querySelector(`[data-scroll-tokens="${panel.getScrollState().trackedScrollToken}"]`),
        ).not.toBeNull();
        expectOldestTileReachable();
    });
});
