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
  { act: 1, label: '01 全国 3D 仓网态势' },
  { act: 2, label: '02 效期沙漏与 GSP 卫士' },
  { act: 3, label: '03 3D 航线重组推演' },
  { act: 4, label: '04 受控执行与 QP 闭环' },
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
    <div className="director-dock" role="toolbar" aria-label="冷链战情导演控制器">
      <button
        className={`dir-play-btn ${playing ? 'is-playing' : ''}`}
        onClick={onTogglePlay}
        title="Space 播放/暂停自动导演"
      >
        {playing ? '⏸ 暂停演播' : '▶ 自动演播'}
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

      <button className="dir-hide-btn" onClick={onToggleHide} title="按 H 键显示/隐藏导演控制条">
        隐藏 (H)
      </button>
    </div>
  );
}
