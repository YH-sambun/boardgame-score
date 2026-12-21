// 장기 컴퓨터 계산을 화면과 따로 돌리는 웹 워커 (계산 중에도 화면이 멈추지 않게)
import { pickMove } from './janggi-ai.js?v=202612210001';

self.onmessage = (e) => {
  const { id, b, s, level } = e.data;
  try { self.postMessage({ id, move: pickMove(b, s, level) }); } catch (err) { self.postMessage({ id, error: String(err?.message || err) }); }
};
