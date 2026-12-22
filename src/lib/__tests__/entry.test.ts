import { describe, expect, it } from "vitest";
import { isNewerVersion } from "@/config/appVersion";
import { actionFromNativeLink, actionFromSearch } from "@/lib/deepLink";

describe("isNewerVersion", () => {
  it("逐段比較數字，不是比字串", () => {
    expect(isNewerVersion("0.10.0", "0.9.9")).toBe(true);
    expect(isNewerVersion("0.7", "0.7.0")).toBe(false);
    expect(isNewerVersion("0.6.9", "0.7.0")).toBe(false);
  });
});

describe("外部入口", () => {
  it("只接受已知的動作；結束計時不能由網址觸發", () => {
    expect(actionFromSearch("?action=timer")).toBe("timer");
    expect(actionFromSearch("?action=record&x=1")).toBe("record");
    expect(actionFromSearch("?action=stop")).toBeNull();
    expect(actionFromSearch("")).toBeNull();
    expect(actionFromNativeLink("com.selfdefense.app://floating/stop")).toBe("stop");
    expect(actionFromNativeLink("com.selfdefense.app://floating/open")).toBeNull();
  });
});
