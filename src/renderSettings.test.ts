import {
  AdaptiveRenderScaleGovernor,
  FrameLimiter,
  frameRateCap,
  onePercentLowFps,
  resolveRenderScale,
} from "./renderSettings.js";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}

const half = resolveRenderScale("50", "balanced", 1920, 1080, 1);
check(half.percent === 50 && half.hardwareScaling === 2, "50% must halve each render dimension");
const hidpi = resolveRenderScale("100", "balanced", 1920, 1080, 2);
check(hidpi.hardwareScaling === 0.5, "100% must preserve capped high-DPI output");
const auto1080 = resolveRenderScale("auto", "balanced", 1920, 1080, 1);
const auto4k = resolveRenderScale("auto", "balanced", 3840, 2160, 1);
check(auto4k.percent < auto1080.percent, "Auto must reduce internal resolution at 4K");
check(frameRateCap("display", 144) === 144, "display mode must use measured refresh");
check(frameRateCap("unlimited", 144) === null, "unlimited must not add a software cap");
check(onePercentLowFps([100, ...Array(99).fill(1000 / 60)]) === 10, "1% low must report the slowest percentile");

const limiter = new FrameLimiter();
check(limiter.shouldRender(1000, 60), "first capped frame must render");
check(!limiter.shouldRender(1005, 60), "early capped frame must be skipped");
check(limiter.shouldRender(1017, 60), "due capped frame must render");

limiter.reset();
check(limiter.shouldRender(1000, 144), "144 Hz starts immediately");
check(limiter.shouldRender(1006.9, 144), "slightly early frame should render");
check(!limiter.shouldRender(1007.1, 144), "early frame must consume the interval");

const governor = new AdaptiveRenderScaleGovernor();
for (let index = 0; index < 7; index += 1) check(governor.sample(40) === null, "brief pressure must not adapt");
check(governor.sample(40) === 1, "sustained pressure must reduce scale once");
for (let index = 0; index < 15; index += 1) check(governor.sample(60) === null, "cooldown must prevent oscillation");
for (let index = 0; index < 29; index += 1) check(governor.sample(60) === null, "recovery must be sustained");
check(governor.sample(60) === 0, "sustained recovery must restore scale once");
const cappedGovernor = new AdaptiveRenderScaleGovernor();
for (let index = 0; index < 20; index += 1) {
  check(cappedGovernor.sample(30, 30) === null, "an intentional 30 FPS cap must not reduce render scale");
}

console.log("render scale, frame cap, and adaptive cooldown check passed");
