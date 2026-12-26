import { useEffect, useRef, useState } from "react";

const RATIO_MAP = {
  free: null,
  passport: 35 / 45,
  square: 1,
  card: 85.6 / 54,
  landscape: 16 / 9,
};

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export default function InteractiveCropper({ file, cropRatio, onChange }) {
  const boxRef = useRef(null);
  const dragRef = useRef(null);
  const [imgUrl, setImgUrl] = useState("");
  const [natSize, setNatSize] = useState({ w: 1, h: 1 });
  const [rect, setRect] = useState({ x: 0.15, y: 0.1, w: 0.7, h: 0.8 });

  useEffect(() => {
    if (!file) {
      setImgUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setImgUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!natSize.w || !natSize.h) return;
    const target = RATIO_MAP[cropRatio];
    if (!target) {
      onChange?.(rect);
      return;
    }
    const imgRatio = natSize.w / natSize.h;
    let w = 0.72;
    let h = (w * imgRatio) / target;
    if (h > 0.84) {
      h = 0.84;
      w = (h * target) / imgRatio;
    }
    const next = { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
    setRect(next);
    onChange?.(next);
  }, [cropRatio, natSize.w, natSize.h]);

  const startDrag = (mode, e) => {
    e.preventDefault();
    e.stopPropagation();
    const bounds = boxRef.current?.getBoundingClientRect();
    if (!bounds) return;
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startRect: { ...rect },
      bw: bounds.width,
      bh: bounds.height,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / d.bw;
    const dy = (e.clientY - d.startY) / d.bh;
    const s = d.startRect;
    const minSize = 0.08;
    const ratio = RATIO_MAP[cropRatio];
    const imgRatio = natSize.w / natSize.h;

    if (d.mode === "move") {
      const next = {
        ...s,
        x: clamp(s.x + dx, 0, 1 - s.w),
        y: clamp(s.y + dy, 0, 1 - s.h),
      };
      setRect(next);
      onChange?.(next);
      return;
    }

    let left = s.x;
    let top = s.y;
    let right = s.x + s.w;
    let bottom = s.y + s.h;

    if (d.mode.includes("l")) left = clamp(s.x + dx, 0, right - minSize);
    if (d.mode.includes("r")) right = clamp(s.x + s.w + dx, left + minSize, 1);
    if (d.mode.includes("t")) top = clamp(s.y + dy, 0, bottom - minSize);
    if (d.mode.includes("b")) bottom = clamp(s.y + s.h + dy, top + minSize, 1);

    let w = right - left;
    let h = bottom - top;

    if (ratio) {
      h = (w * imgRatio) / ratio;
      if (d.mode.includes("t")) top = bottom - h;
      else bottom = top + h;
      if (top < 0) {
        top = 0;
        h = bottom - top;
        w = (h * ratio) / imgRatio;
      }
      if (bottom > 1) {
        bottom = 1;
        h = bottom - top;
        w = (h * ratio) / imgRatio;
      }
      if (d.mode.includes("l")) left = right - w;
      else right = left + w;
      if (left < 0 || right > 1) return;
    }

    const next = { x: left, y: top, w, h };
    setRect(next);
    onChange?.(next);
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  if (!file || !imgUrl) return null;

  return (
    <div className="cropper-wrap mt-8">
      <small className="muted">
        Mouse se box ko drag karke move karein ya corners se size badlein
      </small>
      <div
        ref={boxRef}
        className="cropper-stage"
        onPointerMove={onMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <img
          src={imgUrl}
          alt="Crop preview"
          draggable={false}
          onLoad={(e) =>
            setNatSize({
              w: e.currentTarget.naturalWidth || 1,
              h: e.currentTarget.naturalHeight || 1,
            })
          }
        />
        <div
          className="cropper-selection"
          style={{
            left: `${rect.x * 100}%`,
            top: `${rect.y * 100}%`,
            width: `${rect.w * 100}%`,
            height: `${rect.h * 100}%`,
          }}
          onPointerDown={(e) => startDrag("move", e)}
        >
          <span className="cropper-handle tl" onPointerDown={(e) => startDrag("tl", e)} />
          <span className="cropper-handle tr" onPointerDown={(e) => startDrag("tr", e)} />
          <span className="cropper-handle bl" onPointerDown={(e) => startDrag("bl", e)} />
          <span className="cropper-handle br" onPointerDown={(e) => startDrag("br", e)} />
        </div>
      </div>
    </div>
  );
}
