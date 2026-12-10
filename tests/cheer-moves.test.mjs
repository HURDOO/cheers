import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  BODY,
  CROWD_GAP,
  DEFAULT_CAMERA,
  beatAt,
  buildSkeleton,
  buildTimeline,
  entryIndexAt,
  loopTimeline,
  pairFrame,
  resolveMove,
  samplePose,
  secondsAt,
} from "../src/app/archive/moves/engine.ts";
import { ARM, IDLE, MOVE_LIBRARY } from "../src/app/archive/moves/library.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(readFileSync(path.join(root, "src/data/generated/catalog.json"), "utf8"));
const songsDir = path.join(root, "src/app/archive/moves/songs");

/** 화면과 같은 방식으로 곡 파일마다 동작 사전과 타임라인을 만듭니다. */
const SONGS = await Promise.all(readdirSync(songsDir).filter((file) => file.endsWith(".ts")).sort().map(async (file) => {
  const module = await import(pathToFileURL(path.join(songsDir, file)).href);
  const own = (module.moves ?? []).map((spec) => resolveMove(spec, ARM, IDLE));
  const library = { ...MOVE_LIBRARY, ...Object.fromEntries(own.map((move) => [move.id, move])) };
  return { file, choreo: module.choreo, own, library, timeline: buildTimeline(module.choreo, library, IDLE) };
}));

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

test("곡 파일 이름과 곡 ID가 같고, 공개된 곡을 가리킨다", () => {
  assert.ok(SONGS.length > 0);
  SONGS.forEach(({ file, choreo }) => {
    assert.equal(file, `${choreo.songId}.ts`);
    assert.ok(catalog.songs.some(({ id }) => id === choreo.songId), `${choreo.songId}가 공개 카탈로그에 없습니다.`);
  });
});

test("동작표의 줄은 공개된 가사의 빈 줄이 아닌 줄을 가리키고 박자 순서대로 놓인다", () => {
  SONGS.forEach(({ choreo, library }) => {
    const lines = catalog.songs.find(({ id }) => id === choreo.songId).lyrics.lines;
    choreo.entries.forEach((entry, index) => {
      assert.ok(lines[entry.line]?.trim(), `${choreo.songId} ${entry.line}번 줄이 비어 있습니다.`);
      assert.ok(library[entry.move], `${choreo.songId}: ${entry.move} 동작이 사전에 없습니다.`);
      // 반복 구간은 앞의 가사 줄을 다시 가리킬 수 있으므로 박자 순서만 봅니다.
      if (index > 0) assert.ok(entry.beat > choreo.entries[index - 1].beat, `${choreo.songId} ${index}번째 줄 박자 순서`);
    });
    assert.ok(choreo.endBeat > choreo.entries[choreo.entries.length - 1].beat);
    choreo.highlights.forEach(({ move, line }) => {
      assert.ok(library[move], `${choreo.songId}: 카드 동작 ${move}가 없습니다.`);
      assert.ok(lines[line]?.trim(), `${choreo.songId}: 카드 가사 ${line}번 줄이 비어 있습니다.`);
    });
  });
});

test("동작표의 싱크 영상은 사용자가 고른 곡 영상 중 하나다", () => {
  SONGS.forEach(({ choreo }) => {
    const videos = catalog.songs.find(({ id }) => id === choreo.songId).videos;
    assert.ok(videos.some(({ videoId }) => videoId === choreo.sync.videoId), `${choreo.songId}: 싱크 영상이 곡 영상 목록에 없습니다.`);
    const anchors = choreo.sync.anchors ?? [];
    anchors.forEach((anchor, index) => {
      if (index > 0) {
        assert.ok(anchor.beat > anchors[index - 1].beat && anchor.seconds > anchors[index - 1].seconds, `${choreo.songId} 기준점 순서`);
      }
      assert.ok(Math.abs(secondsAt(choreo.sync, anchor.beat) - anchor.seconds) < 1e-9);
      assert.ok(Math.abs(beatAt(choreo.sync, anchor.seconds) - anchor.beat) < 1e-9);
    });
  });
});

test("모든 동작은 키 박자가 동작 길이 안에 있고 순서대로 놓인다", () => {
  const moves = [...Object.values(MOVE_LIBRARY), ...SONGS.flatMap(({ own }) => own)];
  moves.forEach((move) => {
    assert.ok(move.keys.length > 0, `${move.id} 키 없음`);
    move.keys.forEach((key, index) => {
      assert.ok(key.at >= 0 && key.at < move.beats, `${move.id} ${key.at}`);
      if (index > 0) assert.ok(key.at > move.keys[index - 1].at, `${move.id} 키 순서`);
    });
    assert.ok(move.poster >= 0 && move.poster < move.beats, `${move.id} poster`);
    assert.ok(loopTimeline(move).length === move.keys.length + 2);
  });
  SONGS.forEach(({ own }) => own.forEach((move) => assert.ok(!MOVE_LIBRARY[move.id], `${move.id}가 공용 동작과 겹칩니다.`)));
});

// 곡마다 따로 검사해야 한 곡의 실패가 다른 곡 검사를 가리지 않습니다.
SONGS.forEach(({ choreo, timeline }) => test(`${choreo.songId}: 곡 전체에서 자세가 유효하고 뼈 길이가 변하지 않는다`, () => {
  {
    const first = choreo.entries[0].beat;
    for (let beat = first - 4; beat <= choreo.endBeat + 4; beat += 0.05) {
      const pose = samplePose(timeline, beat);
      Object.entries(pose).forEach(([name, value]) => {
        if (typeof value === "number") assert.ok(Number.isFinite(value), `${choreo.songId} ${beat} ${name}`);
      });
      const skeleton = buildSkeleton(pose, 0, beat);
      [0, 1].forEach((side) => {
        assert.ok(Math.abs(distance(skeleton.shoulders[side], skeleton.elbows[side]) - BODY.upperArm) < 1e-6);
        assert.ok(Math.abs(distance(skeleton.elbows[side], skeleton.hands[side]) - BODY.foreArm) < 1e-6);
        assert.ok(Math.abs(distance(skeleton.hips[side], skeleton.knees[side]) - BODY.thigh) < 1e-6);
        assert.ok(Math.abs(distance(skeleton.knees[side], skeleton.feet[side]) - BODY.shin) < 1e-6);
        assert.ok(skeleton.feet[side][1] >= -1e-6, `${choreo.songId} ${beat.toFixed(2)}박: 발이 바닥 아래로 내려갔습니다.`);
      });
    }
  }
}));

test("현장 영상용 기준점은 사이를 직선으로 잇는다", () => {
  const sync = { videoId: "x", beat0: 10, beatSeconds: 0.5, anchors: [{ beat: 0, seconds: 10 }, { beat: 8, seconds: 14.2 }, { beat: 16, seconds: 18.2 }] };
  assert.ok(Math.abs(secondsAt(sync, 4) - 12.1) < 1e-9);
  assert.ok(Math.abs(secondsAt(sync, 20) - 20.2) < 1e-9);
  assert.ok(Math.abs(secondsAt(sync, -2) - 9) < 1e-9);
  assert.ok(Math.abs(beatAt(sync, 16.2) - 12) < 1e-9);
});

test("야야야 두산: 검토에서 확정한 핵심 순간이 동작표에 반영되어 있다", () => {
  const { choreo, timeline } = SONGS.find(({ choreo }) => choreo.songId === "doosan-bears-yayaya-doosan");
  const song = catalog.songs.find(({ id }) => id === choreo.songId);
  assert.equal(song.videos[0].videoId, choreo.sync.videoId);
  // '왔어 왔어'는 음원 분석으로 35.0초 무렵에 시작합니다.
  assert.ok(Math.abs(secondsAt(choreo.sync, 80) - 34.99) < 0.05);
  // 벌스 첫 줄(48박): '달려'(48)에 숙이고, '달려'(50)에 들고, '나가자'(52)에 뒤로 꺾었다가 돌아오며 '야!'(53.5)
  assert.ok(samplePose(timeline, 48.6).bend > 50, "첫 '달려'에서 숙이지 않았습니다.");
  assert.ok(Math.abs(samplePose(timeline, 50.3).bend) < 10, "두 번째 '달려'에서 들지 않았습니다.");
  assert.ok(samplePose(timeline, 52.1).bend < -20, "'나가자'에서 뒤로 꺾지 않았습니다.");
  const ya = samplePose(timeline, 53.6);
  assert.ok(ya.bend > -10 && ya.bend < 10, "'야!'에서 똑바로 돌아오지 않았습니다.");
  assert.ok(ya.mouth > 0.5, "'야!'에서 입을 벌리지 않았습니다.");
  // '우리가 왔어'는 '우'(83.9박)에 이미 주먹이 올라가 있어야 합니다.
  assert.ok(samplePose(timeline, 83.9).right.upper[1] > 0.8, "'우리가 왔어' 주먹이 늦습니다.");
  // 마지막 '야야야!'는 박자마다 두 팔을 세 번 올립니다.
  const raised = (beat) => samplePose(timeline, beat).left.upper[1] > 0.8 && samplePose(timeline, beat).right.upper[1] > 0.8;
  [164.9, 165.9, 166.9].forEach((beat) => assert.ok(raised(beat), `${beat}박에서 팔을 올리지 않았습니다.`));
  [165.4, 166.4].forEach((beat) => assert.ok(!raised(beat), `${beat}박에서 팔을 내리지 않았습니다.`));
  // 2절 '두산 베어스'(152박)도 1절과 같은 동작입니다.
  assert.ok(samplePose(timeline, 152.6).bend > 50 && samplePose(timeline, 156.1).bend < -20);
  // 후렴과 벌스는 1·2절 모두 어깨동무, '왔어 왔어'만 혼자입니다.
  assert.ok(samplePose(timeline, 20).partner > 0.99);
  assert.ok(samplePose(timeline, 52).partner > 0.99);
  assert.ok(samplePose(timeline, 84).partner < 0.01);
  assert.ok(samplePose(timeline, 108).partner > 0.99);
  assert.ok(samplePose(timeline, 128.6).partner > 0.99);
  // 줄 찾기
  assert.equal(entryIndexAt(choreo, -1), -1);
  assert.equal(choreo.entries[entryIndexAt(choreo, 85)].line, 13);
  assert.equal(entryIndexAt(choreo, choreo.endBeat + 2), -1);
});

test("함께 손 모으기: 양옆 사람 안쪽 손이 주인공 오른손과 가운데에서 만나고, 팔 길이는 그대로다", () => {
  const hand = (items) => items.filter((item) => item.kind === "circle" && item.part === "skin").at(-1);
  const near = (a, b) => Math.hypot(a.cx - b.cx, a.cy - b.cy);
  const gathered = pairFrame({ ...IDLE, crowd: 1, gather: 1 }, 0, DEFAULT_CAMERA);
  const mainHand = hand(gathered.main);
  const ghostHands = gathered.front.filter((item) => item.kind === "circle");
  assert.equal(ghostHands.length, 2);
  ghostHands.forEach((item) => assert.ok(near(item, mainHand) < 0.12, `옆 사람 손이 가운데로 오지 않았습니다: ${near(item, mainHand)}`));
  const apart = pairFrame({ ...IDLE, crowd: 1, gather: 0 }, 0, DEFAULT_CAMERA);
  apart.front.filter((item) => item.kind === "circle").forEach((item) => assert.ok(near(item, hand(apart.main)) > 0.15));
  // 닿지 않는 먼 곳을 가리켜도 팔 길이는 변하지 않습니다.
  [[0.1, 1.0, 0.36], [3, 3, 3], [-CROWD_GAP + 0.25, 1.1, 0]].forEach((target) => {
    const skeleton = buildSkeleton({ ...IDLE, tilt: 8, shift: 0.08 }, -CROWD_GAP, 0, { index: 1, target, weight: 1 });
    assert.ok(Math.abs(distance(skeleton.shoulders[1], skeleton.elbows[1]) - BODY.upperArm) < 1e-6);
    assert.ok(Math.abs(distance(skeleton.elbows[1], skeleton.hands[1]) - BODY.foreArm) < 1e-6);
  });
});

test("민족의 아리아: 검토에서 확정한 동작이 동작표에 반영되어 있다", () => {
  const { timeline } = SONGS.find(({ choreo }) => choreo.songId === "korea-university-minjogui-aria");
  const at = (beat) => samplePose(timeline, beat);
  // 벌스는 오른손 하나만 올립니다. '자유~'(6박), 2절 '자유~'(188박 무렵)
  [6, 188].forEach((beat) => {
    assert.ok(at(beat).right.upper[1] > 0.8, `${beat}박: 오른손을 올리지 않았습니다.`);
    assert.ok(at(beat).left.upper[1] < 0, `${beat}박: 왼손은 내려 있어야 합니다.`);
  });
  // 후렴은 어깨동무한 채 음절(2박마다)에 숙이고 사이 박에 듭니다. 두 줄(32박)에 16번.
  [104, 136, 248].forEach((start) => {
    let bows = 0;
    let down = false;
    // 다음 줄 첫 음절은 -0.15박에 미리 숙이므로 그 직전(31.1박)까지만 셉니다.
    for (let beat = start - 0.5; beat < start + 31.1; beat += 0.05) {
      const pose = at(beat);
      if (beat <= start + 31) assert.ok(pose.partner > 0.99, `${beat.toFixed(2)}박: 어깨동무를 풀었습니다.`);
      if (!down && pose.bend > 30) bows += 1;
      down = pose.bend > 30;
    }
    assert.equal(bows, 16, `${start}박부터 숙인 횟수`);
    for (let beat = start; beat < start + 32; beat += 2) {
      assert.ok(at(beat).bend > 40, `${beat}박 음절에서 숙이지 않았습니다.`);
      assert.ok(at(beat + 1).bend < 10, `${beat + 1}박에서 들지 않았습니다.`);
    }
  });
  // 2절 무반주 두 줄(216~247박)은 숙이지 않고 어깨동무한 채 2박마다 좌우로 흔듭니다.
  for (let beat = 216; beat < 247; beat += 0.25) {
    assert.ok(at(beat).bend < 5 && at(beat).partner > 0.99, `${beat}박: 무반주에서는 서서 어깨동무합니다.`);
  }
  assert.ok(at(216).tilt < -4 && at(218).tilt > 4 && at(220).tilt < -4);
  // 간주 '고대' 연호: '고'(168~182박 짝수, 8번)에만 오른 주먹을 올리고, '대'에서는 당깁니다. 어깨동무는 풉니다.
  let punches = 0;
  let raised = false;
  for (let beat = 166; beat < 184; beat += 0.05) {
    const up = at(beat).right.upper[1] > 0.8 && at(beat).right.fist;
    if (up && !raised) punches += 1;
    raised = up;
  }
  assert.equal(punches, 8, "'고대' 연호 주먹 횟수");
  for (let beat = 168; beat <= 182; beat += 2) {
    const go = at(beat);
    assert.ok(go.right.upper[1] > 0.8 && go.right.fist && go.partner < 0.01, `${beat}박 '고'에서 주먹을 올리지 않았습니다.`);
    assert.ok(go.left.upper[1] < 0, `${beat}박: 왼손은 내려 있어야 합니다.`);
    if (beat < 182) assert.ok(at(beat + 1.2).right.upper[1] < 0.5, `${beat + 1}박 '대'에서 주먹을 당기지 않았습니다.`);
  }
  // 숙이기 정점은 음절 박에 옵니다(0.15박 앞에서는 아직 내려가는 중).
  assert.ok(at(106).bend > at(105.85).bend && at(106.05).bend > 44);
  // 대기 자세: 시작 전과 벌스 줄 첫 박에는 팔을 내리고 무릎을 거의 굽히지 않습니다.
  [-8, 0, 16, 184].forEach((beat) => {
    const pose = at(beat);
    assert.ok(pose.right.upper[1] < -0.9 && pose.right.fore[2] < 0.3 && pose.knee < 0.1, `${beat}박 대기 자세가 엉거주춤합니다.`);
  });
  // 오른손은 앞으로 뻗어 앞에서 올라갑니다(정점 전 중간 지점에서 손이 몸 앞에 있습니다).
  assert.ok(at(3).right.upper[2] > 0.7, "벌스 오른손이 앞에서 올라오지 않습니다.");
  // 노래가 끝난 뒤 손을 들지 않습니다.
  for (let beat = 294; beat <= 300; beat += 0.25) assert.ok(at(beat).right.upper[1] < 0.5, `${beat}박: 끝나고 손을 들었습니다.`);
});

test("연세여 사랑한다: 검토에서 확정한 동작이 동작표에 반영되어 있다", () => {
  const { choreo, timeline } = SONGS.find(({ choreo }) => choreo.songId === "yonsei-university-yonseiyeo-saranghanda");
  // 어깨동무 출렁은 한쪽에 2박씩: 짝수 박마다 좌우 끝이 번갈아 옵니다(0·4박 오른쪽, 2·6박 왼쪽).
  [8, 12, 40, 104, 136].forEach((beat) => assert.ok(samplePose(timeline, beat).tilt > 6, `${beat}박 오른쪽`));
  [10, 14, 42, 106, 138].forEach((beat) => assert.ok(samplePose(timeline, beat).tilt < -6, `${beat}박 왼쪽`));
  [9, 11, 13].forEach((beat) => assert.ok(Math.abs(samplePose(timeline, beat).tilt) < 1, `${beat}박 가운데`));
  // '나는 연세를 사랑한다': 단장 구호가 끝날 때마다 한 번씩, 모두 6번 어깨동무를 풀고 오른손을 뻗으며 외칩니다.
  const shouts = [68.38, 73.3, 78.11, 83.36, 88.7, 92.92];
  assert.ok(Math.abs(secondsAt(choreo.sync, shouts[0]) - 294.9) < 0.05);
  assert.ok(Math.abs(secondsAt(choreo.sync, shouts[5]) - 305.27) < 0.05);
  const reaching = (beat) => {
    const pose = samplePose(timeline, beat);
    return pose.right.fist && pose.right.upper[1] > 0.5 && pose.mouth > 0.9;
  };
  shouts.forEach((beat) => {
    const pose = samplePose(timeline, beat);
    assert.ok(reaching(beat), `${beat}박에 오른손을 뻗고 외치지 않았습니다.`);
    assert.ok(pose.partner < 0.01, `${beat}박에 어깨동무를 풀지 않았습니다.`);
    assert.ok(Math.abs(pose.bend) < 1 && Math.abs(pose.tilt) < 1, `${beat}박에 허리를 숙이거나 젖혔습니다.`);
    assert.ok(pose.left.upper[1] < 0, `${beat}박에 왼손은 내려 둡니다.`);
  });
  shouts.slice(0, 5).forEach((beat, index) => assert.ok(!reaching((beat + shouts[index + 1]) / 2 + 0.6), `${index + 1}번째 외침 뒤 손을 당기지 않았습니다.`));
  let count = 0;
  let previous = false;
  for (let beat = 56; beat < 100; beat += 0.05) {
    const now = reaching(beat);
    if (now && !previous) count += 1;
    previous = now;
  }
  assert.equal(count, 6);
  for (let beat = -2; beat <= choreo.endBeat; beat += 0.25) assert.ok(Math.abs(samplePose(timeline, beat).bend) < 1, `${beat}박 허리`);
  assert.ok(samplePose(timeline, 63).partner > 0.99);
  assert.ok(samplePose(timeline, 66).partner < 0.01);
  assert.ok(samplePose(timeline, 100).partner > 0.99);
});

test("Forever: 검토에서 확정한 동작이 동작표에 반영되어 있다", () => {
  const { timeline } = SONGS.find(({ choreo }) => choreo.songId === "korea-university-forever");
  // 곡 내내 어깨동무하고 두 박자씩 좌우로 출렁입니다. 뛰지 않습니다.
  for (let beat = 0; beat < 320; beat += 0.25) assert.ok(samplePose(timeline, beat).lift < 0.01, `${beat}박에서 뛰었습니다.`);
  assert.ok(samplePose(timeline, 0.9).tilt < -5 && samplePose(timeline, 2.9).tilt > 5, "구음에서 좌우로 출렁이지 않았습니다.");
  [40, 72, 100, 200, 230].forEach((beat) => assert.ok(samplePose(timeline, beat).partner > 0.99, `${beat}박에서 어깨동무를 풀었습니다.`));
  // '울려라 이곳에 Forever' 끝 'For에버! 에버! 에버 에버 에버!'(줄 시작 + 9·11·13·14·15박)에 숙이고, 사이에 듭니다.
  [80, 112, 208, 240, 280].forEach((line) => {
    [9, 11, 13, 14, 15].forEach((offset) => assert.ok(samplePose(timeline, line + offset - 0.2).bend > 40, `${line + offset}박 '에버'에서 숙이지 않았습니다.`));
    [9.5, 11.5, 13.5, 14.5].forEach((offset) => assert.ok(samplePose(timeline, line + offset - 0.2).bend < 20, `${line + offset}박에서 들지 않았습니다.`));
    assert.ok(Math.abs(samplePose(timeline, line + 5).bend) < 5, `${line + 5}박 출렁 구간에서 숙였습니다.`);
  });
  // 간주: 휴대폰 불빛 없이 어깨동무를 풀고 '고'(짝수 박 130~186)마다 오른손 주먹, '대'에 당깁니다.
  for (let go = 130; go <= 186; go += 2) {
    const up = samplePose(timeline, go);
    assert.ok(up.partner < 0.01 && up.right.fist && up.right.upper[1] > 0.8, `${go}박 '고'에서 주먹을 내밀지 않았습니다.`);
    assert.ok(samplePose(timeline, go + 1).right.upper[1] < 0.3, `${go + 1}박 '대'에서 당기지 않았습니다.`);
  }
  // '신화 되리라'에서 젖혀 다음 줄 '울려'(281박)까지 버티고, '울려라'의 '라'(282박)에서 똑바로 돌아옵니다.
  [266, 272, 279, 280.5, 281.1].forEach((beat) => assert.ok(samplePose(timeline, beat).bend < -30, `${beat}박에서 젖히고 있지 않습니다.`));
  assert.ok(Math.abs(samplePose(timeline, 282).bend) < 5, "'라'에서 돌아오지 않았습니다.");
  // 마지막 느린 줄은 어깨동무한 채 네 박자씩 작게 살랑살랑 (319박 이후는 곡 끝 페이드)
  assert.ok(samplePose(timeline, 298.9).tilt < -3 && samplePose(timeline, 302.9).tilt > 3 && samplePose(timeline, 306.9).tilt < -3);
  for (let beat = 296; beat < 319; beat += 0.25) {
    const pose = samplePose(timeline, beat);
    assert.ok(pose.partner > 0.99 && Math.abs(pose.bend) < 1 && Math.abs(pose.tilt) <= 4.5 + 1e-9, `${beat}박 마지막 줄`);
  }
});

test("하늘 끝까지: 학우 동작(어깨동무 출렁 + 아카라카 교호)이 동작표에 반영되어 있다", () => {
  const { timeline } = SONGS.find(({ choreo }) => choreo.songId === "yonsei-university-haneul-kkeutkkaji");
  const at = (beat) => samplePose(timeline, beat);
  const right = (beat) => at(beat).tilt > 5;
  const left = (beat) => at(beat).tilt < -5;
  // 연호 구간 밖은 어깨동무하고 좌우로 출렁이기만 합니다.
  [[0, 104], [168, 247]].forEach(([from, to]) => {
    for (let beat = from; beat < to; beat += 0.25) {
      const pose = at(beat);
      assert.ok(pose.partner > 0.99, `${beat}박: 어깨동무를 풀었습니다.`);
      assert.ok(Math.abs(pose.bend) < 1 && pose.right.upper[1] < 0.5, `${beat}박: 출렁 외 동작이 있습니다.`);
    }
  });
  // 맨 처음 '오오오'는 두 배 느리게: 8k박 오른쪽, 8k+4박 왼쪽
  for (let beat = 0; beat < 40; beat += 8) {
    assert.ok(right(beat) && left(beat + 4), `${beat}박 오른쪽, ${beat + 4}박 왼쪽(느리게)`);
    assert.ok(Math.abs(at(beat + 2).tilt) < 4, `${beat + 2}박은 아직 가운데를 지나는 중이어야 합니다.`);
  }
  // 못갖춘마디: '피어(나)라 (그)대(여)' — '나'(4k박)에서 오른쪽, 2박 뒤 왼쪽. 1절·2절 모두.
  [[40, 104], [168, 232]].forEach(([from, to]) => {
    for (let beat = from; beat < to; beat += 4) assert.ok(right(beat) && left(beat + 2), `${beat}박 오른쪽, ${beat + 2}박 왼쪽`);
  });
  // 마지막 '하·늘·끝·까·지'(232~240박) 한 글자마다 오른쪽·왼쪽…, 남은 박에 왼쪽·오른쪽·왼쪽 하고 끝
  [232, 236, 240, 244].forEach((beat) => assert.ok(right(beat), `${beat}박 오른쪽`));
  [234, 238, 242, 246].forEach((beat) => assert.ok(left(beat), `${beat}박 왼쪽`));
  assert.ok(Math.abs(at(247.8).tilt) < 1, "마지막에 가운데에서 끝나지 않았습니다.");
  // 아카라카: 단장 선창 동안 듣고, 후창에서 오른손을 들어 올리며 외칩니다.
  assert.ok(at(105).partner < 0.01 && at(105).mouth < 0.5 && at(105).right.upper[1] < 0);
  [108.2, 109.2, 110.2, 110.8].forEach((beat) => {
    const pose = at(beat);
    assert.ok(pose.mouth > 0.9 && pose.partner < 0.01 && pose.right.upper[1] > 0.8, `${beat}박 후창에서 오른손을 들지 않았습니다.`);
  });
  // 교호 8단어: 단어마다 오른손을 한 번씩 뻗습니다(후창 뒤 당긴 111.35박부터 셉니다).
  let reaches = 0;
  let up = false;
  for (let beat = 111.36; beat < 127.5; beat += 0.05) {
    const raised = at(beat).right.upper[1] > 0.8;
    if (raised && !up) reaches += 1;
    up = raised;
  }
  assert.equal(reaches, 8, "교호 단어마다 한 번씩 8번");
  for (let beat = 112; beat <= 126; beat += 2) {
    const pose = at(beat);
    assert.ok(pose.right.upper[1] > 0.8 && pose.right.fist && pose.mouth > 0.9, `${beat}박 단어에서 오른손을 뻗지 않았습니다.`);
    assert.ok(pose.left.upper[1] < 0 && pose.partner < 0.01);
    assert.ok(at(beat + 1.3).right.upper[1] < 0.5, `${beat + 1.3}박에서 당기지 않았습니다.`);
  }
  // 헤이 연세 야: '헤이 연'에 한 번 뻗고, '세'에서 두 팔을 내렸다가, '야'에서 두 손 번쩍.
  assert.ok(at(128.3).right.upper[1] > 0.8 && at(128.3).left.upper[1] < 0);
  const se = at(129.6);
  assert.ok(se.left.upper[1] < -0.8 && se.right.upper[1] < -0.8 && se.knee > 0.25, "'세'에서 두 팔을 내리지 않았습니다.");
  const ya = at(131);
  assert.ok(ya.left.upper[1] > 0.8 && ya.right.upper[1] > 0.8 && ya.mouth > 0.9, "'야'에서 두 손을 들지 않았습니다.");
  // 2절 앞 '오오오': 어깨동무한 채 박마다 점프
  for (let beat = 136; beat <= 164; beat += 1) {
    assert.ok(at(beat).partner > 0.99 && at(beat).lift < 0.01 && at(beat).knee > 0.25, `${beat}박 착지`);
    assert.ok(at(beat + 0.5).lift > 0.06, `${beat + 0.5}박 점프`);
  }
});
