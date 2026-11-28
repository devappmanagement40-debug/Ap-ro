import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";

// One-off presentation assembly. All generated media stays outside Git.
const dir = path.resolve("generated-artifacts/axiom-presentation");
const logo = path.resolve("attached_assets/generated_images/axiom-group-logo-transparent.png");
const font = execFileSync("fc-match", ["-f", "%{file}", "DejaVu Sans:style=Bold"], { encoding: "utf8" });
const regular = execFileSync("fc-match", ["-f", "%{file}", "DejaVu Sans"], { encoding: "utf8" });
mkdirSync(dir, { recursive: true });
const scenes = [
  ["01-city", "AXIOM GROUP", "A visual introduction"],
  ["02-team", "PEOPLE & IDEAS", "Technology starts with everyday needs"],
  ["03-phone", "SMARTPHONES", "Everyday digital tools"],
  ["04-laptop", "COMPUTERS", "Work and connected tools"],
  ["05-motorcycle", "MOTORCYCLES", "Mobility for modern routines"],
  ["06-toyota", "TOYOTA", "A look at everyday mobility"],
  ["07-tesla", "TESLA", "A look at electric mobility"],
  ["08-powerbank", "POWER BANKS", "Portable charging devices"],
  ["09-charging", "AXIOM CHARGING", "Illustrative shared charging solutions"],
  ["10-community", "AXIOM GROUP", "Explore the platform at your own pace"],
];
function run(args) {
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-filter_complex_threads", "1", ...args], {
    stdio: ["ignore", "inherit", "inherit"], maxBuffer: 8 * 1024 * 1024,
  });
}
function probe(file) {
  return JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], { encoding: "utf8" }));
}
const encoding = ["-an", "-c:v", "libx264", "-preset", "fast", "-crf", "21", "-maxrate", "6500k", "-bufsize", "13000k", "-threads", "2", "-pix_fmt", "yuv420p", "-r", "25", "-movflags", "+faststart"];
const outputs = [];
for (let index = 0; index < scenes.length; index++) {
  const [name, title, subtitle] = scenes[index];
  const input = path.join(dir, `${name}.mp4`);
  if (!existsSync(input)) throw new Error(`Missing generated scene: ${name}`);
  const metadata = probe(input);
  if (Number(metadata.format.duration) < 7.5) throw new Error(`Scene is too short: ${name}`);
  const out = path.join(dir, `render-${String(index + 1).padStart(2, "0")}.mp4`);
  const titleFile = path.join(dir, `title-${index}.txt`);
  const subtitleFile = path.join(dir, `subtitle-${index}.txt`);
  writeFileSync(titleFile, title);
  writeFileSync(subtitleFile, subtitle);
  const filter = [
    "[0:v]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=25,setsar=1,setpts=PTS-STARTPTS[base]",
    "[1:v]scale=238:-1,format=rgba[logo]",
    "[base][logo]overlay=1620:50:shortest=1," +
    "drawbox=x=0:y=820:w=1920:h=260:color=0x071628@0.86:t=fill," +
    "drawbox=x=92:y=860:w=7:h=130:color=0xa8cf3f:t=fill," +
    `drawtext=fontfile='${font}':textfile='${titleFile}':fontsize=49:fontcolor=white:x=125:y=864,` +
    `drawtext=fontfile='${regular}':textfile='${subtitleFile}':fontsize=31:fontcolor=0xd8e8ec:x=125:y=930,` +
    `drawtext=fontfile='${regular}':text='AI-generated illustrative scenes':fontsize=20:fontcolor=white@0.9:x=125:y=1030,` +
    `drawtext=fontfile='${font}':text='${String(index + 1).padStart(2, "0")} / 10':fontsize=23:fontcolor=0xa8cf3f:x=1690:y=951[v]`,
  ].join(";");
  if (!existsSync(out)) {
    console.log(`Rendering ${name}`);
    run(["-i", input, "-loop", "1", "-i", logo, "-filter_complex", filter, "-map", "[v]", "-t", "8", ...encoding, out]);
  }
  outputs.push(out);
}
function card(name, title, subtitle) {
  const out = path.join(dir, name);
  const titleFile = path.join(dir, `${name}-title.txt`);
  const subFile = path.join(dir, `${name}-subtitle.txt`);
  writeFileSync(titleFile, title);
  writeFileSync(subFile, subtitle);
  if (!existsSync(out)) run([
    "-f", "lavfi", "-i", "color=c=0x071628:s=1920x1080:r=25:d=5", "-loop", "1", "-i", logo,
    "-filter_complex",
    "[1:v]scale=600:-1[logo];[0:v][logo]overlay=(W-w)/2:135:shortest=1," +
    "drawbox=x=760:y=620:w=400:h=5:color=0xa8cf3f:t=fill," +
    `drawtext=fontfile='${font}':textfile='${titleFile}':fontsize=49:fontcolor=white:x=(w-text_w)/2:y=690,` +
    `drawtext=fontfile='${regular}':textfile='${subFile}':fontsize=29:fontcolor=0x8bd5e6:x=(w-text_w)/2:y=772,` +
    `drawtext=fontfile='${regular}':text='Illustrative film - AI-generated scenes':fontsize=22:fontcolor=white@0.8:x=(w-text_w)/2:y=990,` +
    "fade=t=in:st=0:d=0.5,fade=t=out:st=4.5:d=0.5[v]",
    "-map", "[v]", "-t", "5", ...encoding, out,
  ]);
  return out;
}
const intro = card("intro.mp4", "WELCOME TO AXIOM GROUP", "People. Technology. Everyday possibilities.");
const outro = card("outro.mp4", "EXPLORE AXIOM GROUP", "Discover the presentation and available platform features.");
const list = path.join(dir, "concat.txt");
writeFileSync(list, [intro, ...outputs, outro].map(file => `file '${file}'`).join("\n"));
const final = path.join(dir, "axiom-group-presentation-1080p-90s.mp4");
run(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", final]);
const finalMetadata = probe(final);
const video = finalMetadata.streams.find(stream => stream.codec_type === "video");
if (video.width !== 1920 || video.height !== 1080 || Math.abs(Number(finalMetadata.format.duration) - 90) > 0.2) {
  throw new Error("Final export did not match 1080p / 90 second requirements.");
}
writeFileSync(path.join(dir, "validation.json"), JSON.stringify({
  durationSeconds: Number(finalMetadata.format.duration),
  width: video.width, height: video.height,
  bytes: statSync(final).size,
  narration: false, scenes: scenes.length,
}, null, 2));
console.log(`Finished: ${final}`);
