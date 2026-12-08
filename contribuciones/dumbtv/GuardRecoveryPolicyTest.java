package tv.dumbtv.home;

/** New standalone regression tests; no Android runtime or device data. */
public final class GuardRecoveryPolicyTest {
    private static int passed;
    private static void check(String name, boolean condition) {
        if (!condition) throw new AssertionError(name);
        passed++;
        System.out.println("PASS " + name);
    }
    private static boolean cancels(String pkg, String cls) {
        return GuardRecoveryPolicy.shouldCancelForWindow(
                "example.launcher", pkg, cls, "example.system.home", "Home", "Overlay");
    }
    public static void main(String[] args) {
        check("initial retry", GuardRecoveryPolicy.shouldRetry(0, false, true));
        check("second retry", GuardRecoveryPolicy.shouldRetry(1, false, true));
        check("retry limit", !GuardRecoveryPolicy.shouldRetry(2, false, true));
        check("paused", !GuardRecoveryPolicy.shouldRetry(0, true, true));
        check("inactive", !GuardRecoveryPolicy.shouldRetry(0, false, false));
        check("first delay", GuardRecoveryPolicy.delayMs(1) == 250L);
        check("second delay", GuardRecoveryPolicy.delayMs(2) == 500L);
        check("unknown package", !cancels(null, null));
        check("own home", !cancels("example.launcher", "Home"));
        check("own overlay", !cancels("example.launcher", "Overlay"));
        check("own unknown activity", !cancels("example.launcher", null));
        check("own other activity", cancels("example.launcher", "Settings"));
        check("system home", !cancels("example.system.home", "Home"));
        check("system UI", !cancels("com.android.systemui", "Window"));
        check("android", !cancels("android", "Window"));
        check("unrelated application", cancels("example.player", "Playback"));
        System.out.println(passed + "/16 checks passed");
    }
}
