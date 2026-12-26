# <out> <voice>: "maisie" = the game's own clips, anything else = newly made with that voice
import asyncio, json, subprocess, sys, os, re, edge_tts
out, voice = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
man = json.load(open("public/audio/manifest.json", encoding="utf8"))
src = open("src/content.ts", encoding="utf8").read()
own = re.findall(r"""(?:\bA\(|\bMe\('[^']*', |\bV\('[^']*', )(?:'((?:[^'\\]|\\.)*)'|"([^"]*)")""", src)
texts = sorted({(a or b).replace("[", "").replace("]", "").replace("\\'", "'") for a, b in own})
def conv(f, n): subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f, "-ac", "1", "-ar", "16000", "-f", "f32le", f"{out}/{n}.f32"], check=True)
async def main():
    sem = asyncio.Semaphore(8); lst = []
    async def one(n, t):
        if voice == "maisie":
            f = "public/audio/" + os.path.basename(man["alya|" + t])
        else:
            f = f"{out}/{n}.mp3"
            async with sem:
                for _ in range(3):
                    try: await edge_tts.Communicate(t, voice, rate="-12%").save(f); break
                    except Exception: await asyncio.sleep(1)
        await asyncio.to_thread(conv, f, n)
    have = [t for t in texts if voice != "maisie" or "alya|" + t in man]
    print(len(texts), "sentences,", len(have), "with a clip")
    json.dump([{"text": t} for t in have], open(f"{out}/list.json", "w", encoding="utf8"))
    await asyncio.gather(*[one(n, t) for n, t in enumerate(have)])
asyncio.run(main())
