import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import cookieParser from "cookie-parser";
import authRouter from "../Route/Auth.route.js";

test("logout clears the user session and pending OAuth state cookies", async () => {
    const app = express();
    app.use(cookieParser());
    app.use("/auth", authRouter);
    const server = app.listen(0);

    try {
        await new Promise((resolve) => server.once("listening", resolve));
        const { port } = server.address();
        const response = await fetch(`http://127.0.0.1:${port}/auth/logout`, {
            method: "POST",
            headers: { Cookie: "tji_user_session=stale;tji_google_oauth_state=stale" },
        });
        const cookies = response.headers.getSetCookie();

        assert.equal(response.status, 204);
        assert.equal(cookies.length, 2);
        assert.ok(cookies.some((cookie) => cookie.startsWith("tji_user_session=") && cookie.includes("Expires=Thu, 01 Jan 1970")));
        assert.ok(cookies.some((cookie) => cookie.startsWith("tji_google_oauth_state=") && cookie.includes("Expires=Thu, 01 Jan 1970")));
    } finally {
        await new Promise((resolve) => server.close(resolve));
    }
});
