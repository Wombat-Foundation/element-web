/*
Copyright 2026 Element Creations Ltd.

SPDX-License-Identifier: AGPL-3.0-only OR GPL-3.0-only OR LicenseRef-Element-Commercial
Please see LICENSE files in the repository root for full details.
*/

// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { act, render, screen } from "test-utils-rtl";

import NodeAnimator from "./NodeAnimator";

describe("<NodeAnimator />", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const innerRef = React.createRef<HTMLElement>();
    const getComponent = (text: string, right: string) => (
        <NodeAnimator startStyles={[{ top: "-10px" }]} innerRef={innerRef}>
            <span data-testid="child" style={{ top: "0px", right }}>
                {text}
            </span>
        </NodeAnimator>
    );

    it("moves a new child from its start style to its own style", () => {
        render(getComponent("before", "0px"));
        expect(screen.getByTestId("child")).toHaveStyle({ top: "-10px" });

        act(() => {
            vi.runAllTimers();
        });
        expect(screen.getByTestId("child")).toHaveStyle({ top: "0px" });
    });

    it("renders changes to a child straight away", () => {
        const { rerender } = render(getComponent("before", "0px"));
        act(() => {
            vi.runAllTimers();
        });
        const node = screen.getByTestId("child");

        rerender(getComponent("after", "5px"));

        // It must stay the same element, or changes to its style would not be animated.
        expect(screen.getByTestId("child")).toBe(node);
        expect(node).toHaveTextContent("after");
        expect(node).toHaveStyle({ top: "0px", right: "5px" });
        expect(innerRef.current).toBe(node);
    });
});
