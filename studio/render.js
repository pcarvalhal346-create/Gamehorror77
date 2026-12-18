/* Forja Studio — render offline + masterização + análise (browser). */
(function (root) {
  'use strict';
  async function renderSong(song, { sampleRate = 44100, targetLUFS, ceilingTP, log = console.log } = {}) {
    const t0 = Date.now();
    const seconds = song.bars * 4 * 60 / song.bpm + (song.tail || 4);
    const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
    const S = root.ForjaEngine.create(ctx, { bpm: song.bpm, deferred: true });
    song.build(S);
    log(`${S.queue.length} eventos; a renderizar ${seconds.toFixed(1)} s @ ${sampleRate} Hz…`);
    const W = 1, LOOK = 0.5, onProgress = arguments[1]?.onProgress;
    S.scheduleUntil(W + LOOK);
    for (let k = 1; k * W < seconds - 0.05; k++) {
      ctx.suspend(k * W).then(() => { S.scheduleUntil((k + 1) * W + LOOK); onProgress && onProgress(k * W / seconds); ctx.resume(); });
    }
    const buf = await ctx.startRendering();
    const raw = [buf.getChannelData(0), buf.getChannelData(1)];
    const A = root.ForjaAnalysis;
    const pre = A.analyze(raw, sampleRate);
    log('pré-master: ' + JSON.stringify({ LUFS: pre.integratedLUFS, TP: pre.truePeakDBTP, clips: pre.clippedSamples }));
    const m = song.master || {};
    const out = A.master(raw, sampleRate, { targetLUFS: targetLUFS ?? m.targetLUFS ?? -9, ceilingTP: ceilingTP ?? m.ceilingTP ?? -1, log });
    const post = A.analyze(out, sampleRate);
    log(`render total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    return { channels: out, sampleRate, pre, post };
  }
  root.ForjaRender = { renderSong };
})(typeof window !== 'undefined' ? window : globalThis);
