const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { mkdirSync } = require("node:fs");

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH || process.env.CHROME_BIN
      ? { executablePath: process.env.CHROME_PATH || process.env.CHROME_BIN }
      : { channel: "chrome" }),
    args: [
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--no-sandbox",
    ],
  });
  const errors = [];
  mkdirSync("captures", { recursive: true });
  try {
    for (const touch of [false, true]) {
      const page = await browser.newPage({
        viewport: touch
          ? { width: 740, height: 360 }
          : { width: 960, height: 540 },
        hasTouch: touch,
        isMobile: touch,
      });
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error" && !message.text().includes("404"))
          errors.push(message.text());
      });
      await page.goto(
        process.env.TEST_URL || process.env.GAME_URL || "http://127.0.0.1:8111",
      );
      await page.waitForFunction(
        () => document.querySelector("#name").textContent === "Deagle",
      );
      if (touch) {
        await page.tap('[data-tab="settings"]');
        await page.tap("#editHUD");
        const button = page.locator('[data-act="duck"]');
        const dock = await button.boundingBox();
        await page.mouse.move(
          dock.x + dock.width / 2,
          dock.y + dock.height / 2,
        );
        await page.mouse.down();
        await page.mouse.move(478, 241, { steps: 3 });
        await page.mouse.up();
        assert.equal(await page.locator("#editTitle").textContent(), "Присед");
        await page.tap("#canLook");
        await page.tap("#latch");
        await page.locator("#controlScale").fill("120");
        await page.tap("#saveHUD");
        const saved = await page.evaluate(
          () => JSON.parse(localStorage.getItem("tl-studio-1")).settings,
        );
        assert(
          saved.toggles.includes("duck") && saved.lookButtons.includes("duck"),
        );
        assert.equal(saved.sizes.duck, 120);
        assert(Math.abs(saved.hud.wide.duck[0] * 740 - 478) < 2);
        console.log(
          "HUD drag, scale, latch, look permission and storage passed",
        );
      }
      await page.click('[data-tab="shop"]');
      assert.equal(await page.locator("#weapons button").count(), 9);
      await page.click('[data-weapon="m4"]');
      assert.equal(await page.locator("#wallet").textContent(), "1250 ОЧК.");
      await page.click('[data-weapon="m4"]');
      assert.equal(await page.locator("#wallet").textContent(), "1250 ОЧК.");
      await page.click('[data-tab="inventory"]');
      assert.equal(await page.locator("#cards button").count(), 20);
      for (const card of await page.locator("#cards button").all()) {
        await card.click();
        assert.equal(
          await page.locator("#name").innerText(),
          await card.locator("b").innerText(),
        );
      }
      await page.locator("#cards button").first().click();
      await page.click("#pistol");
      await page.click("#resume");
      await page.waitForFunction(
        () => document.querySelector("#ammo").textContent === "7 / 7",
      );
      const toggleSlow = () =>
        touch ? page.tap('[data-act="slow"]') : page.keyboard.press("z");
      await toggleSlow();
      const indicator = touch
        ? '[data-act="slow"][aria-pressed="true"]'
        : "#timeMode";
      await page.waitForSelector(indicator, { state: "visible" });
      assert.match(await page.locator(indicator).innerText(), /×0[.]35/);
      await toggleSlow();
      await page.waitForSelector(indicator, { state: "hidden" });
      assert(await page.locator('[data-act="aim"]').isDisabled());
      if (!touch) {
        await page.mouse.down({ button: "right" });
        await page.waitForTimeout(400);
        assert(await page.locator("#scope").isHidden());
        assert(await page.locator("#dot").isVisible());
        await page.mouse.up({ button: "right" });
      }
      if (touch) {
        const crouch = page.locator('[data-act="duck"]');
        const box = await crouch.boundingBox();
        assert(Math.abs(box.x + box.width / 2 - 478) < 2);
        await crouch.tap();
        await page.waitForFunction(
          () => document.querySelector("#state").textContent === "CROUCH",
        );
        await crouch.tap();
        await page.waitForFunction(
          () => document.querySelector("#state").textContent === "GROUND",
        );
        await page.tap('[data-act="shoot"]');
      } else {
        await page.mouse.down();
        await page.mouse.up();
      }
      await page.waitForFunction(
        () => document.querySelector("#ammo").textContent === "6 / 7",
      );
      assert.equal(
        await page.locator("#kills").textContent(),
        "0",
        "the starting lane should be empty",
      );
      if (touch) await page.tap('[data-act="reload"]');
      else await page.keyboard.press("r");
      await page.waitForFunction(
        () => document.querySelector("#ammo").textContent === "7 / 7",
      );
      await page.screenshot({
        path: "captures/" + (touch ? "touch" : "desktop") + "-arena.png",
      });
      if (touch) await page.tap('[data-act="trick"]');
      else await page.keyboard.press("q");
      await page.waitForFunction(() => document.querySelector("#dot").hidden);
      await page.waitForTimeout(690);
      await page.screenshot({
        path: "captures/toss-" + (touch ? "mobile" : "desktop") + ".png",
      });
      if (touch) await page.tap('[data-act="switch"]');
      else await page.keyboard.press("e");
      await page.waitForFunction(
        () => document.querySelector("#name").textContent === "Butterfly Knife",
      );
      console.log("Deagle, reload and quick switch passed");
      if (!touch) {
        await page.keyboard.press("CapsLock");
        await page.keyboard.down("w");
        await page.waitForFunction(
          () => Number(document.querySelector("#speed").innerText) > 380,
        );
        await page.keyboard.down("Space");
        await page.waitForFunction(
          () => document.querySelector("#state").textContent === "AIR",
        );
        await page.waitForFunction(() =>
          document.querySelector("#chain").textContent.includes("BHOP"),
        );
        await page.keyboard.up("Space");
        await page.keyboard.up("w");
        const slot = async (number, name) => {
          await page.keyboard.press("Digit" + number);
          await page.waitForFunction(
            (n) => document.querySelector("#name").textContent === n,
            name,
          );
        };
        await slot(1, "M4 Vector");
        await page.mouse.down({ button: "right" });
        await page.waitForSelector("#scope:not(.optic)", { state: "visible" });
        await page.mouse.up({ button: "right" });
        await slot(2, "Deagle");
        await page.waitForSelector("#scope", { state: "hidden" });
        await slot(3, "Butterfly Knife");
        await page.keyboard.press("i");
        await page.locator("#cards button").nth(2).click();
        await page.click("#resume");
        await slot(3, "M9 Bayonet");
        await page.waitForTimeout(1800);
        await page.screenshot({ path: "captures/m9-grip.png" });
        await page.keyboard.press("i");
        await page.locator("#cards button").nth(1).click();
        await page.click("#resume");
        await slot(3, "Karambit");
        await page.waitForTimeout(1400);
        await page.keyboard.press("f");
      } else {
        const cdp = await page.context().newCDPSession(page);
        const center = async (selector) => {
          const r = await page.locator(selector).boundingBox();
          assert(r);
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        };
        const stick = await center("#stick"),
          jump = await center('[data-act="jump"]');
        const look = { x: 420, y: 100, id: 2 };
        const send = (type, touchPoints) =>
          cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
        await send("touchStart", [{ ...stick, id: 1 }, look]);
        await send("touchMove", [
          { x: stick.x, y: stick.y - 32, id: 1 },
          { ...look, x: 450 },
        ]);
        await send("touchStart", [
          { x: stick.x, y: stick.y - 32, id: 1 },
          { ...look, x: 450 },
          { ...jump, id: 3 },
        ]);
        await page.waitForFunction(
          () =>
            Number(document.querySelector("#speed").innerText) > 10 &&
            document.querySelector("#state").textContent === "AIR",
        );
        await send("touchEnd", []);
        await page.tap('[data-act="trick"]');
      }
      await page.waitForTimeout(380);
      await page.screenshot({
        path: "captures/" + (touch ? "mobile" : "desktop") + ".png",
      });
      console.log(
        touch
          ? "Multitouch movement, look input and jump passed"
          : "Inventory, pointer lock entry, sprint, jump, slots and inspect passed",
      );
      await page.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
