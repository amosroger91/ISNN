import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ffmpegPath, ffprobePath } from "../server/config.mjs";
import { run } from "../server/process.mjs";
import { COVER_FRAMES, coverShortOpening, SHORT } from "../server/sports/produce.mjs";
import { createCanvas } from "../server/canvas.mjs";
import { drawEndCardButtons } from "../server/sports/broadcast.mjs";

const pixel = async (file, frame) => {
  const raw = await run(ffmpegPath, ["-hide_banner", "-loglevel", "error", "-i", file, "-vf", `select='eq(n,${frame})',crop=2:2:${SHORT.width / 2}:${SHORT.height / 2},format=rgb24`,
    "-frames:v", "1", "-f", "rawvideo", "-"], { binary: true });
  return [...raw.subarray(0, 3)];
};

// YouTube's Shorts feed shows a frame of the video, not the uploaded
// thumbnail, so each Short opens on its thumbnail card.
test("a Short opens on its thumbnail for a few frames and keeps its length and sound", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "isnn-cover-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const short = path.join(directory, "segment-01.mp4");
  const cover = path.join(directory, "segment-01.jpg");
  await run(ffmpegPath, ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", `color=c=blue:s=${SHORT.width}x${SHORT.height}:r=30:d=1`,
    "-f", "lavfi", "-i", "sine=f=440:d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", short]);
  await run(ffmpegPath, ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", `color=c=red:s=${SHORT.width}x${SHORT.height}`, "-frames:v", "1", cover]);
  await coverShortOpening(short, cover);
  const [r0, , b0] = await pixel(short, 0);
  assert.ok(r0 > 200 && b0 < 60, "frame 0 is the thumbnail");
  const [rN, , bN] = await pixel(short, COVER_FRAMES);
  assert.ok(bN > 200 && rN < 60, "the Short itself resumes right after");
  const probe = JSON.parse(await run(ffprobePath, ["-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "json", short]));
  assert.ok(Math.abs(Number(probe.format.duration) - 1) < 0.05, "same length");
  assert.ok(probe.streams.some(({ codec_type }) => codec_type === "audio"), "sound kept");
});

test("the end card's buttons draw at every moment without error", () => {
  const canvas = createCanvas(SHORT.width, SHORT.height);
  const ctx = canvas.getContext("2d");
  for (const elapsed of [0, 0.4, 0.9, 1.7, 2.5, 4]) drawEndCardButtons(ctx, SHORT.width, 800, elapsed);
  const { data } = ctx.getImageData(SHORT.width / 2 + 140, 854, 1, 1);
  assert.ok(data[1] > 180 && data[2] > 180, "SUBSCRIBE ends filled in the house teal");
});

test("Short captions show one to three words at a time and break at punctuation", async () => {
  const { captionGroups } = await import("../server/sports/broadcast.mjs");
  const words = "No. 14 LSU pulled off one of the biggest upsets, beating Houston.".split(" ")
    .map((word, index) => ({ word, start: index * 0.3, end: index * 0.3 + 0.3 }));
  const groups = captionGroups(words).map((group) => group.map(({ word }) => word).join(" "));
  assert.deepEqual(groups, ["No.", "14 LSU pulled", "off one of", "the biggest", "upsets,", "beating Houston."]);
  for (const group of groups) assert.ok(group.split(" ").length <= 3);
});

test("a Short's hook plays first, then the story, then the sign-off", async (t) => {
  const { joinShortAudio } = await import("../server/sports/produce.mjs");
  const directory = await mkdtemp(path.join(os.tmpdir(), "isnn-hook-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const tone = (file, seconds, frequency) => run(ffmpegPath, ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i",
    `sine=frequency=${frequency}:duration=${seconds}:sample_rate=48000`, "-ac", "2", file]);
  const [story, hook, signoff, output] = ["story.wav", "hook.wav", "signoff.wav", "short.wav"].map((name) => path.join(directory, name));
  await Promise.all([tone(story, 10, 440), tone(hook, 2, 660), tone(signoff, 3, 330)]);
  await joinShortAudio(story, output, { start: 2, end: 8 }, signoff, undefined, hook);
  const probe = await run(ffprobePath, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", output]);
  assert.ok(Math.abs(Number(String(probe.stdout ?? probe).trim()) - 11) < 0.05);
  await joinShortAudio(story, output, { start: 2, end: 8 }, null, undefined, hook);
  const hookOnly = await run(ffprobePath, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", output]);
  assert.ok(Math.abs(Number(String(hookOnly.stdout ?? hookOnly).trim()) - 8) < 0.05);
  // At a quicker pace the story takes less time and the extras keep theirs.
  await joinShortAudio(story, output, { start: 2, end: 8 }, signoff, undefined, hook, { pace: 1.2 });
  const paced = await run(ffprobePath, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", output]);
  assert.ok(Math.abs(Number(String(paced.stdout ?? paced).trim()) - 10) < 0.05);
});

test("a Short keeps its story's opening sentences up to its target length", async () => {
  const { shortStoryEnd } = await import("../server/sports/produce.mjs");
  const parts = [
    { text: "LSU beat No. 1 Houston,", start: 10, end: 11.6 },
    { text: "seventy-one to sixty-eight.", start: 11.7, end: 13.2 },
    { text: "It was their first win over a top team in years.", start: 13.5, end: 16.4 },
    { text: "The Tigers were missing three starters.", start: 16.7, end: 19.1 },
    { text: "Next up is Texas on Saturday.", start: 19.4, end: 21.2 },
  ];
  // Whole sentences only: the cut lands on a full stop, with a beat after it.
  assert.equal(shortStoryEnd(parts, { start: 10, end: 21.6, budget: 7 }), 16.7 - 0.02);
  // The pace stretches the budget.
  assert.equal(shortStoryEnd(parts, { start: 10, end: 21.6, budget: 7, pace: 1.4 }), 19.4 - 0.02);
  // Never less than the first sentence.
  assert.equal(shortStoryEnd(parts, { start: 10, end: 21.6, budget: 1 }), 13.5 - 0.02);
  // A story that fits is kept whole.
  assert.equal(shortStoryEnd(parts, { start: 10, end: 21.6, budget: 30 }), 21.5);
});
