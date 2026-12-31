import type { WarRoomAct } from '../types';

interface DirectorControllerProps {
  act: WarRoomAct;
  playing: boolean;
  caption: string;
  hidden: boolean;
  onSelectAct: (act: WarRoomAct) => void;
  onTogglePlay: () => void;
  onToggleHide: () => void;
}

const ACT_META: Array<{ act: WarRoomAct; label: string }> = [
  { act: 1, label: '01 失血桑基与雷达' },
  { act: 2, label: '02 多跳归因与证伪' },
  { act: 3, label: '03 止血调音与护栏' },
  { act: 4, label: '04 受控执行与回流' },
];

export function DirectorController({
  act,
  playing,
  caption,
  hidden,
  onSelectAct,
  onTogglePlay,
  onToggleHide,
}: DirectorControllerProps) {
  if (hidden) return null;

  return (
    <div className="director-dock" role="toolbar" aria-label="电商止血战情导演控制器">
      <button
        className={`dir-play-btn ${playing ? 'is-playing' : ''}`}
        onClick={onTogglePlay}
        title="Space 播放/暂停自动导演"
      >
        {playing ? '⏸ 暂停演播' : '▶ 自动战情'}
      </button>

      <div className="dir-acts">
        {ACT_META.map((item) => (
          <button
            key={item.act}
            className={`dir-act-btn ${act === item.act ? 'is-active' : ''}`}
            onClick={() => onSelectAct(item.act)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="dir-caption">{caption}</div>

      <button className="dir-hide-btn" onClick={onToggleHide} title="按 H 键显示/隐藏控制条">
        纯净模式 (H)
      </button>
    </div>
  );
}
