import type { MoveSpec, SongChoreo } from "../engine";

/**
 * 야야야 두산 동작표 (시안)
 *
 * 박자: 대표 영상(공식 음원)을 박자 분석해 140BPM, 0번 박자 0.70초로 맞췄습니다.
 * 한 줄은 8박입니다. 동작은 두산 치어리더 응원 직캠 두 편을 0.25초 간격으로 보고 초안을 잡은 뒤
 * 사용자 검토(2026-12-06)로 고쳤습니다. 두 직캠 모두 같은 음원을 틀어 0.15~0.3초 안쪽으로 시간이 맞습니다.
 * - 후렴(1·2절): 어깨동무 출렁 + '두산!' 주먹
 * - 벌스: '달려'에 숙이고, '달려'에 들고, '나가자'에 뒤로 꺾었다 돌아오며 '야!'
 * - '왔어 왔어 우리가 왔어 허슬두!': 혼자 주먹 찌르기
 */
export const choreo: SongChoreo = {
  songId: "doosan-bears-yayaya-doosan",
  basis: "2024·2026 두산 치어리더 응원 직캠과 공식 음원을 보고 정리한 동작이에요.",
  references: [
    { label: "2026 서현숙 치어리더 응원직캠 (스포츠디비_Cheers)", url: "https://www.youtube.com/watch?v=itbmHON5dUo" },
    { label: "2024 이다영 치어리더 응원직캠 (스포츠디비_Cheers)", url: "https://www.youtube.com/watch?v=xx_xq0DQGF8" },
  ],
  sync: { videoId: "-yOrqWL5-ek", beat0: 0.7007, beatSeconds: 0.428566 },
  entries: [
    { line: 0, beat: 0, move: "clap-chant" },
    { line: 1, beat: 8, move: "clap-chant" },
    { line: 3, beat: 16, move: "link-sway-chant" },
    { line: 4, beat: 24, move: "link-sway-chant" },
    { line: 5, beat: 32, move: "link-sway" },
    { line: 6, beat: 40, move: "link-sway-chant" },
    { line: 8, beat: 48, move: "bend-ya" },
    { line: 9, beat: 56, move: "bend-ya" },
    { line: 10, beat: 64, move: "bend-ya" },
    { line: 11, beat: 72, move: "bend-ya", label: "숙이고 들고 꺾고 주먹" },
    { line: 13, beat: 80, move: "wasseo-punch" },
    { line: 14, beat: 88, move: "wasseo-punch" },
    { line: 16, beat: 96, move: "link-sway-chant" },
    { line: 17, beat: 104, move: "link-sway-chant" },
    { line: 18, beat: 112, move: "link-sway" },
    { line: 19, beat: 120, move: "link-sway-chant" },
    { line: 21, beat: 128, move: "bend-ya" },
    { line: 22, beat: 136, move: "bend-ya" },
    { line: 23, beat: 144, move: "bend-ya" },
    { line: 24, beat: 152, move: "bend-ya", label: "숙이고 들고 꺾고 주먹" },
    { line: 26, beat: 160, move: "finale-ya" },
  ],
  endBeat: 168,
  highlights: [
    { move: "bend-ya", line: 8 },
    { move: "link-sway-chant", line: 3 },
    { move: "wasseo-punch", line: 13 },
  ],
};

/** 이 곡은 공용 동작 사전만 씁니다. */
export const moves: MoveSpec[] = [];
