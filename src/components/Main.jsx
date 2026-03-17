import { useEffect, useRef, useState } from "react";

const fallbackMeme = {
  topText: "Liquid milk?",
  bottomText: "Then answer him!",
  imgUrl: "https://i.imgflip.com/1bij.jpg",
  templateName: "One Does Not Simply",
};

const layerConfig = {
  topText: {
    label: "Top text",
    xPct: 5,
    yPct: 4,
    fontScale: 0.09,
  },
  bottomText: {
    label: "Bottom text",
    xPct: 5,
    yPct: 78,
    fontScale: 0.09,
  },
};

const layerKeys = Object.keys(layerConfig);

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function clampLayerPosition(layer, captionNode, width, height) {
  if (!width || !height) {
    return layer;
  }

  const captionWidth = captionNode?.offsetWidth ?? 0;
  const captionHeight = captionNode?.offsetHeight ?? 0;
  const xPx = clamp(
    (layer.xPct / 100) * width,
    0,
    Math.max(0, width - captionWidth)
  );
  const yPx = clamp(
    (layer.yPct / 100) * height,
    0,
    Math.max(0, height - captionHeight)
  );

  return {
    ...layer,
    xPct: width ? (xPx / width) * 100 : layer.xPct,
    yPct: height ? (yPx / height) * 100 : layer.yPct,
  };
}

export default function Main() {
  const [meme, setMeme] = useState(fallbackMeme);
  const [templates, setTemplates] = useState([]);
  const [status, setStatus] = useState("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [activeLayer, setActiveLayer] = useState("topText");
  const [downloadStatus, setDownloadStatus] = useState("idle");
  const [downloadMessage, setDownloadMessage] = useState("");
  const [stageSize, setStageSize] = useState({
    width: 0,
    height: 0,
  });
  const [textLayers, setTextLayers] = useState(() =>
    layerKeys.reduce((accumulator, key) => {
      accumulator[key] = {
        xPct: layerConfig[key].xPct,
        yPct: layerConfig[key].yPct,
        fontScale: layerConfig[key].fontScale,
      };

      return accumulator;
    }, {})
  );
  const stageRef = useRef(null);
  const imageRef = useRef(null);
  const captionRefs = useRef({});
  const dragStateRef = useRef(null);

  function handleChange(event) {
    const { value, name } = event.currentTarget;

    setMeme((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  function getRandomTemplate(nextTemplates = templates) {
    if (!nextTemplates.length) {
      return null;
    }

    const randomIndex = Math.floor(Math.random() * nextTemplates.length);
    let nextTemplate = nextTemplates[randomIndex];

    if (nextTemplates.length > 1 && nextTemplate.url === meme.imgUrl) {
      nextTemplate = nextTemplates[(randomIndex + 1) % nextTemplates.length];
    }

    return nextTemplate;
  }

  function shuffleTemplate(nextTemplates = templates) {
    const nextTemplate = getRandomTemplate(nextTemplates);

    if (!nextTemplate) {
      return;
    }

    setMeme((prev) => ({
      ...prev,
      imgUrl: nextTemplate.url,
      templateName: nextTemplate.name,
    }));
  }

  function resetText() {
    setMeme((prev) => ({
      ...prev,
      topText: fallbackMeme.topText,
      bottomText: fallbackMeme.bottomText,
    }));
  }

  function setCaptionRef(key) {
    return (node) => {
      captionRefs.current[key] = node;
    };
  }

  function updateStageSize() {
    const stageNode = stageRef.current;

    if (!stageNode) {
      return;
    }

    setStageSize({
      width: stageNode.clientWidth,
      height: stageNode.clientHeight,
    });
  }

  function handlePointerDown(key, event) {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    const stageNode = stageRef.current;
    const captionNode = captionRefs.current[key];

    if (!stageNode || !captionNode) {
      return;
    }

    const captionRect = captionNode.getBoundingClientRect();

    dragStateRef.current = {
      key,
      pointerId: event.pointerId,
      offsetX: event.clientX - captionRect.left,
      offsetY: event.clientY - captionRect.top,
    };

    setActiveLayer(key);
    setDownloadMessage("");
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function handlePointerMove(key, event) {
    const dragState = dragStateRef.current;
    const stageNode = stageRef.current;
    const captionNode = captionRefs.current[key];

    if (
      !dragState ||
      dragState.key !== key ||
      dragState.pointerId !== event.pointerId ||
      !stageNode ||
      !captionNode
    ) {
      return;
    }

    const stageRect = stageNode.getBoundingClientRect();
    const maxX = Math.max(0, stageRect.width - captionNode.offsetWidth);
    const maxY = Math.max(0, stageRect.height - captionNode.offsetHeight);
    const nextX = clamp(
      event.clientX - stageRect.left - dragState.offsetX,
      0,
      maxX
    );
    const nextY = clamp(
      event.clientY - stageRect.top - dragState.offsetY,
      0,
      maxY
    );

    setTextLayers((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        xPct: stageRect.width ? (nextX / stageRect.width) * 100 : prev[key].xPct,
        yPct: stageRect.height ? (nextY / stageRect.height) * 100 : prev[key].yPct,
      },
    }));
  }

  function stopDragging(key, event) {
    const dragState = dragStateRef.current;

    if (
      !dragState ||
      dragState.key !== key ||
      dragState.pointerId !== event.pointerId
    ) {
      return;
    }

    dragStateRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  }

  function changeFontSize(key, direction) {
    setActiveLayer(key);
    setDownloadMessage("");
    setTextLayers((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        fontScale: clamp(prev[key].fontScale + direction * 0.01, 0.05, 0.18),
      },
    }));
  }

  function wrapParagraph(ctx, paragraph, maxWidth) {
    if (!paragraph) {
      return [""];
    }

    const words = paragraph.split(" ");
    const lines = [];
    let currentLine = "";

    words.forEach((word) => {
      const nextLine = currentLine ? `${currentLine} ${word}` : word;

      if (ctx.measureText(nextLine).width <= maxWidth || !currentLine) {
        currentLine = nextLine;
        return;
      }

      lines.push(currentLine);
      currentLine = word;
    });

    if (currentLine) {
      lines.push(currentLine);
    }

    return lines;
  }

  function buildWrappedLines(ctx, text, maxWidth) {
    return text
      .split("\n")
      .flatMap((paragraph) => wrapParagraph(ctx, paragraph, maxWidth));
  }

  function drawLayerToCanvas(ctx, key, text) {
    const stageNode = stageRef.current;
    const captionNode = captionRefs.current[key];
    const currentLayer = textLayers[key];

    if (!stageNode || !captionNode || !currentLayer) {
      return;
    }

    const canvasWidth = ctx.canvas.width;
    const canvasHeight = ctx.canvas.height;
    const stageWidth = stageNode.clientWidth || 1;
    const xPx = (currentLayer.xPct / 100) * canvasWidth;
    const yPx = (currentLayer.yPct / 100) * canvasHeight;
    const fontSize = Math.max(18, currentLayer.fontScale * canvasWidth);
    const captionWidth = (captionNode.offsetWidth / stageWidth) * canvasWidth;
    const horizontalPadding = Math.max(10, fontSize * 0.2);
    const maxTextWidth = Math.max(fontSize, captionWidth - horizontalPadding * 2);
    const lines = buildWrappedLines(ctx, text, maxTextWidth);
    const centerX = xPx + captionWidth / 2;
    const lineHeight = fontSize * 1.02;

    ctx.save();
    ctx.font =
      `900 ${fontSize}px Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#000000";
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;
    ctx.lineWidth = Math.max(3, fontSize * 0.09);

    lines.forEach((line, index) => {
      const lineY = yPx + index * lineHeight;
      ctx.strokeText(line, centerX, lineY);
      ctx.fillText(line, centerX, lineY);
    });

    ctx.restore();
  }

  async function downloadMeme() {
    if (!imageRef.current?.complete || !imageRef.current?.naturalWidth) {
      setDownloadMessage("Wait for the current image to finish loading first.");
      return;
    }

    setDownloadStatus("busy");
    setDownloadMessage("");

    try {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Canvas export is not available.");
      }

      canvas.width = imageRef.current.naturalWidth;
      canvas.height = imageRef.current.naturalHeight;
      context.drawImage(imageRef.current, 0, 0, canvas.width, canvas.height);
      drawLayerToCanvas(context, "topText", meme.topText);
      drawLayerToCanvas(context, "bottomText", meme.bottomText);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((nextBlob) => {
          if (nextBlob) {
            resolve(nextBlob);
            return;
          }

          reject(new Error("Image export failed."));
        }, "image/png");
      });

      const fileName =
        meme.templateName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "meme";
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = downloadUrl;
      link.download = `${fileName}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);
      setDownloadMessage("The meme image was downloaded.");
    } catch {
      setDownloadMessage(
        "Download failed. Some remote images block canvas exports."
      );
    } finally {
      setDownloadStatus("idle");
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    async function loadTemplates() {
      try {
        setStatus("loading");
        setErrorMessage("");

        const response = await fetch("https://api.imgflip.com/get_memes", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Template request failed.");
        }

        const payload = await response.json();
        const memeList = payload?.data?.memes;

        if (!payload?.success || !Array.isArray(memeList) || !memeList.length) {
          throw new Error("No meme templates were returned.");
        }

        setTemplates(memeList);
        setStatus("ready");
      } catch (error) {
        if (error.name === "AbortError") {
          return;
        }

        setStatus("error");
        setErrorMessage(
          "Couldn't load meme templates. You can retry or keep editing the fallback meme."
        );
      }
    }

    loadTemplates();

    return () => {
      controller.abort();
    };
  }, [reloadToken]);

  useEffect(() => {
    updateStageSize();

    const stageNode = stageRef.current;

    if (!stageNode) {
      return undefined;
    }

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateStageSize);

      return () => {
        window.removeEventListener("resize", updateStageSize);
      };
    }

    const resizeObserver = new ResizeObserver(() => {
      updateStageSize();
    });

    resizeObserver.observe(stageNode);

    return () => {
      resizeObserver.disconnect();
    };
  }, [meme.imgUrl]);

  useEffect(() => {
    if (!stageSize.width || !stageSize.height) {
      return;
    }

    setTextLayers((prev) => {
      const next = layerKeys.reduce((accumulator, key) => {
        accumulator[key] = clampLayerPosition(
          prev[key],
          captionRefs.current[key],
          stageSize.width,
          stageSize.height
        );
        return accumulator;
      }, {});
      const hasPositionChange = layerKeys.some((key) => {
        const xChanged = Math.abs(next[key].xPct - prev[key].xPct) > 0.05;
        const yChanged = Math.abs(next[key].yPct - prev[key].yPct) > 0.05;

        return xChanged || yChanged;
      });

      return hasPositionChange ? next : prev;
    });
  }, [
    stageSize.width,
    stageSize.height,
    meme.topText,
    meme.bottomText,
    textLayers.topText.fontScale,
    textLayers.bottomText.fontScale,
  ]);

  const canShuffle = templates.length > 0;
  const statusLabel =
    status === "ready"
      ? `${templates.length} templates loaded`
      : status === "loading"
        ? "Loading templates..."
        : "Using fallback mode";

  return (
    <main className="page-content">
      <section className="panel controls-panel" aria-labelledby="editor-title">
        <div className="panel-heading">
          <div>
            <p className="kicker">Editor</p>
            <h2 id="editor-title">Build a meme in a few seconds</h2>
          </div>
          <span className={`status-pill status-${status}`} aria-live="polite">
            {statusLabel}
          </span>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Top text</span>
            <textarea
              name="topText"
              rows="3"
              value={meme.topText}
              placeholder="Liquid milk?"
              onChange={handleChange}
            />
          </label>

          <label className="field">
            <span>Bottom text</span>
            <textarea
              name="bottomText"
              rows="3"
              value={meme.bottomText}
              placeholder="Then answer him!"
              onChange={handleChange}
            />
          </label>
        </div>

        <div className="action-row">
          <button
            type="button"
            className="primary-button"
            onClick={() => shuffleTemplate()}
            disabled={!canShuffle}
          >
            {canShuffle ? "Shuffle meme template" : "Templates are loading"}
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={resetText}
          >
            Reset text
          </button>

          {status === "error" ? (
            <button
              type="button"
              className="ghost-button"
              onClick={() => setReloadToken((prev) => prev + 1)}
            >
              Retry template fetch
            </button>
          ) : null}
        </div>

        <p className="helper-text">
          {status === "error"
            ? errorMessage
            : "Tip: multiline captions are supported, so longer punchlines still render correctly."}
        </p>
      </section>

      <section className="panel preview-panel" aria-labelledby="preview-title">
        <div className="panel-heading">
          <div>
            <p className="kicker">Preview</p>
            <h2 id="preview-title">{meme.templateName}</h2>
          </div>
        </div>

        <div className="meme-frame">
          <div className="meme-stage" ref={stageRef}>
            <img
              ref={imageRef}
              crossOrigin="anonymous"
              src={meme.imgUrl}
              alt={`Meme template ${meme.templateName}`}
              className="meme-image"
              onLoad={updateStageSize}
              onError={() => {
                setMeme((prev) =>
                  prev.imgUrl === fallbackMeme.imgUrl
                    ? prev
                    : {
                        ...prev,
                        imgUrl: fallbackMeme.imgUrl,
                        templateName: fallbackMeme.templateName,
                      }
                );
              }}
            />

            {layerKeys.map((key) => (
              <span
                key={key}
                ref={setCaptionRef(key)}
                className={`meme-text ${activeLayer === key ? "is-active" : ""}`}
                style={{
                  left: `${textLayers[key].xPct}%`,
                  top: `${textLayers[key].yPct}%`,
                  fontSize: `${Math.max(
                    18,
                    textLayers[key].fontScale * (stageSize.width || 700)
                  )}px`,
                }}
                onClick={() => setActiveLayer(key)}
                onPointerDown={(event) => handlePointerDown(key, event)}
                onPointerMove={(event) => handlePointerMove(key, event)}
                onPointerUp={(event) => stopDragging(key, event)}
                onPointerCancel={(event) => stopDragging(key, event)}
              >
                {meme[key]}
              </span>
            ))}
          </div>
        </div>

        <div className="caption-toolbox">
          <p className="helper-text preview-helper">
            Drag either caption with your mouse to place it anywhere inside the
            image.
          </p>

          {layerKeys.map((key) => (
            <div
              key={key}
              className={`caption-control ${
                activeLayer === key ? "caption-control-active" : ""
              }`}
            >
              <div>
                <p className="caption-label">{layerConfig[key].label}</p>
                <p className="caption-size">
                  {Math.round(
                    textLayers[key].fontScale * (stageSize.width || 700)
                  )}
                  px
                </p>
              </div>

              <div className="size-button-row">
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => changeFontSize(key, -1)}
                >
                  A-
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => changeFontSize(key, 1)}
                >
                  A+
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            className="primary-button download-button"
            disabled={downloadStatus === "busy" || !stageSize.width}
            onClick={downloadMeme}
          >
            {downloadStatus === "busy" ? "Preparing download..." : "Download meme"}
          </button>

          {downloadMessage ? (
            <p className="helper-text preview-helper">{downloadMessage}</p>
          ) : null}
        </div>
      </section>
    </main>
  );
}
