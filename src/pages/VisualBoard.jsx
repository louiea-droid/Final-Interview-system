import { useEffect, useMemo, useRef, useState } from "react";

import FullscreenSwitch from "../components/FullscreenSwitch";
import { subscribeAlbums, subscribeAnnouncements, subscribeCandidates, subscribeStaff } from "../lib/firebaseBackend";
import { subscribePublicBoard } from "../lib/publicBoardSync";
import BulletinBox, { bulletinBoxStyle } from "../components/BulletinBox";
import { boardHasContent, bulletinItems, groupsBirthdays, nextRotationBoard, showsInStrip } from "../lib/bulletin";
import { boardCandidates, nowKey, welcomeInterns } from "../lib/candidateVisibility";
import { DETAIL_FIELD, EMPTY_TEXT, boardFromSearch } from "../lib/boards";
import { DEFAULT_BOARD_SETTINGS, subscribeBoardSettings } from "../lib/boardSettings";
import { isShownOnBoard as isAnnouncementShownOnBoard } from "../lib/announcementVisibility";
import { DEFAULT_LAYOUT, isVisible, normalizeLayout, subscribeBoardLayout, subscribeDraftLayout } from "../lib/boardLayout";
import {
  DEFAULT_ANNOUNCEMENT_STYLE,
  resolveAnnouncementStyle,
  subscribeAnnouncementStyle,
} from "../lib/announcementStyle";
import { resolveTextStyle } from "../lib/textStyle";
import { isCarousel, isZigzag, mediaStrokeCss, resolveShapeStyle } from "../lib/shapeStyle";
import { withOpacity } from "../lib/opacity";
import { normalizeCardSettings, scrollsCards } from "../lib/candidateCard";
import { resolveAnimationCss } from "../lib/animationStyle";
import { LOGO_BASE_WIDTH, PHOTO_BASE_WIDTH, positionStyle, scaledPositionStyle } from "../lib/boardGeometry";
import PhotoCarousel from "../components/PhotoCarousel";
import PhotoAdjuster from "../components/PhotoAdjuster";
import VideoAdjuster from "../components/VideoAdjuster";
import TextContent from "../components/TextContent";
import CandidateBoard, { CandidateCard, cardSlotStyle } from "../components/CandidateBoard";
import { assignSlots, entranceStyle, slotLook } from "../lib/cardSlots";
import { useDepartments } from "../lib/departments";
import { departmentColor } from "../lib/hiring";
import AnnouncementBanner from "../components/AnnouncementBanner";
import ZigzagRule from "../components/ZigzagRule";

/* ---------------- ember field ---------------- */

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;

    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);

    t =
      (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^
      t;

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SPARK_COLORS = [
  "224,40,24",
  "255,80,48",
  "255,140,60",
  "255,176,96",
];

function sparkField(
  seed,
  count,
  maxR
) {
  const rand = mulberry32(seed);
  const shadows = [];

  for (let i = 0; i < count; i++) {
    const x = Math.floor(rand() * 1600);
    const y = Math.floor(rand() * 1000);

    const r = +(
      rand() * rand() * maxR
    ).toFixed(1);

    const blur = +(
      (r + 0.5) *
      (1.5 + rand() * 2)
    ).toFixed(1);

    const color =
      SPARK_COLORS[
        Math.floor(
          rand() * SPARK_COLORS.length
        )
      ];

    const alpha = +(
      0.25 + rand() * 0.55
    ).toFixed(2);

    shadows.push(
      `${x}px ${y}px ${blur}px ${r}px rgba(${color},${alpha})`
    );

    if (rand() < 0.35) {
      shadows.push(
        `${x}px ${y}px ${blur + 6}px ${
          r + 1.5
        }px rgba(${color},${+(
          alpha * 0.35
        ).toFixed(2)})`
      );
    }
  }

  return shadows.join(", ");
}

const SPARK_LAYERS = [
  {
    shadow: sparkField(11, 420, 1.2),
    animation:
      "animate-[drift_45s_linear_infinite] opacity-75",
  },
  {
    shadow: sparkField(22, 230, 2.4),
    animation:
      "animate-[drift_28s_linear_infinite] opacity-90",
  },
  {
    shadow: sparkField(33, 120, 4),
    animation:
      "animate-[drift_16s_linear_infinite]",
  },
  {
    shadow: sparkField(44, 36, 8),
    animation:
      "animate-[drift_60s_linear_infinite] opacity-80",
  },
];

/* ---------------- Visual Board ---------------- */

/*
 * `usePublished` (default true) is /visual's normal mode: the published
 * layout, exactly what every viewer sees. The admin-only draft preview at
 * /admin/visual-board/preview renders this same component with it set to
 * false, so "what will this look like" is answered by the very code that
 * decides what it actually looks like - rather than by eyeballing the
 * editor's canvas against a copy of this board that's still showing the
 * last Publish.
 */
export default function DisplayPage({ usePublished = true }) {
  const [rawCandidates, setRawCandidates] = useState([]);

  const [loading, setLoading] =
    useState(true);

  /*
   * The board's own settings (which candidates show), set on the admin
   * Settings page and stored in Firestore, so every screen running /visual -
   * and the dashboard's small embedded preview - follows them live. The
   * admin panel's own light/dark preference is separate and never reaches here.
   */
  const [boardSettings, setBoardSettings] = useState(DEFAULT_BOARD_SETTINGS);

  // ponytail: the browser's online flag misses Wi-Fi that's up with no internet; Firestore's
  // snapshot metadata (fromCache) would catch that if it ever matters
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  useEffect(() => subscribeBoardSettings(setBoardSettings), []);

  /* Export PNG (?export=1): the editor loads this page off-screen and asks it
     for a picture of itself - the capture code only loads in that case. */
  const [isExport] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("export") === "1"
  );
  const loadingRef = useRef(true);
  loadingRef.current = loading; // the export waits for the candidates
  useEffect(() => {
    if (!isExport) return undefined;
    // the editor hands over its current layout (as JSON - objects from another
    // window fail instanceof checks), so even an unsaved change is in the picture
    window.__boardExport = async (layoutJson) => {
      if (layoutJson) setLayout(normalizeLayout(JSON.parse(layoutJson)));
      const started = Date.now();
      while (loadingRef.current && Date.now() - started < 15000) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const { captureThisPage } = await import("../lib/exportBoard");
      return captureThisPage();
    };
    return () => {
      delete window.__boardExport;
    };
  }, [isExport]);

  /* The dashboard's small live preview (an <iframe src="/visual?preview=1">),
     which keeps its own fixed shape - see the phone-portrait check below. */
  const [isPreviewEmbed] = useState(
    () =>
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("preview") === "1"
  );

  /* Taking turns (Settings > TV board): /visual itself only, never the
     dashboard preview or the export. Every board in the turn is followed
     live, so a switch never waits on a download. */
  const rotation = boardSettings.rotation;
  const rotating = usePublished && !isExport && !isPreviewEmbed && rotation.enabled;
  const [stepIndex, setStepIndex] = useState(0);
  const [turn, setTurn] = useState(0); // bumped when a turn stays on the same board, to restart its timer
  const [fading, setFading] = useState(false);
  const [rotationLayouts, setRotationLayouts] = useState({});
  const stepBoards = rotation.steps.map((s) => s.board).join(",");
  useEffect(() => {
    if (!rotating) return undefined;
    const stops = stepBoards
      .split(",")
      .map((name) => subscribeBoardLayout((next) => setRotationLayouts((all) => ({ ...all, [name]: next })), name));
    return () => stops.forEach((stop) => stop());
  }, [rotating, stepBoards]);
  const step = rotation.steps[stepIndex] ?? rotation.steps[0];

  /* /visual shows whichever board the admin chose (or the one whose turn it
     is); the draft preview and the export are told which one in the URL. */
  const board = rotating ? step.board : usePublished ? boardSettings.liveBoard : boardFromSearch(window.location.search);

  /*
   * =========================================================
   * DISPLAY SETTINGS
   * =========================================================
   *
   * The candidate carousel shows a configurable number of candidates
   * across each row - see `perRow` on layout.candidates - scrolling
   * upward continuously rather than swapping discrete sets. The cards
   * themselves live in components/CandidateBoard.jsx, shared with the
   * editor's canvas.
   */

  /* =========================================================
     LOAD CANDIDATES (live)

     /visual reads the public copy, which holds the staff it
     needs too. The signed-in draft preview and the export
     read the full lists, which only admins can.
  ========================================================= */

  const [staff, setStaff] = useState([]);
  useEffect(() => {
    if (usePublished) {
      return subscribePublicBoard((people) => {
        setRawCandidates(people.candidates);
        setStaff(people.staff);
        setLoading(false);
      });
    }
    return subscribeCandidates((rows) => {
      setRawCandidates(rows);
      setLoading(false);
    });
  }, [usePublished]);

  /* =========================================================
     LOAD ANNOUNCEMENTS (live)
  ========================================================= */

  const [rawAnnouncements, setRawAnnouncements] = useState([]);
  const [currentAnnouncement, setCurrentAnnouncement] = useState(0);
  const [announcementStyle, setAnnouncementStyle] = useState(DEFAULT_ANNOUNCEMENT_STYLE);

  useEffect(() => {
    return subscribeAnnouncements(setRawAnnouncements);
  }, []);

  /*
   * A scheduled announcement's moment to start showing isn't itself a
   * Firestore change, so nothing would otherwise prompt the board to
   * re-check which announcements currently pass isShownOnBoard.
   */
  const [announcementsNow, setAnnouncementsNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setAnnouncementsNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  /* Filtered here rather than on arrival, so the "hide past candidates"
     setting and the hide time passing (the 30s tick above) both re-apply it. */
  const candidates = useMemo(() => {
    const now = nowKey(new Date(announcementsNow));
    return board === "welcome"
      ? welcomeInterns(rawCandidates, now)
      : boardCandidates(rawCandidates, boardSettings, now);
  }, [rawCandidates, boardSettings, announcementsNow, board]);

  // the department tag colours from Settings, for cards that use them
  const departments = useDepartments(rawCandidates);

  const announcements = useMemo(
    () =>
      rawAnnouncements
        .filter((a) => isAnnouncementShownOnBoard(a) && showsInStrip(a))
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rawAnnouncements, announcementsNow]
  );

  useEffect(() => {
    return subscribeAnnouncementStyle(setAnnouncementStyle);
  }, []);

  useEffect(() => {
    if (currentAnnouncement >= announcements.length) {
      setCurrentAnnouncement(0);
    }
  }, [currentAnnouncement, announcements.length]);

  useEffect(() => {
    if (announcements.length <= 1) return;

    const timer = window.setInterval(() => {
      setCurrentAnnouncement(
        (previous) => (previous + 1) % announcements.length
      );
    }, announcementStyle.cycleSeconds * 1000);

    return () => window.clearInterval(timer);
  }, [announcements.length, announcementStyle.cycleSeconds]);

  /* =========================================================
     LOAD BOARD LAYOUT (live)

     Where the logo, every text block, and any photos or shapes sit
     - and whether each is shown at all - set from /admin/visual-board
     and synced here through Firestore's own realtime updates, the
     same way subscribeCandidates/subscribeAnnouncements work above.
  ========================================================= */

  const [ownLayout, setLayout] = useState(DEFAULT_LAYOUT);
  const layout = rotating ? rotationLayouts[board] ?? ownLayout : ownLayout;

  /* Bulletin boxes: staff and albums are only fetched while a box is shown.
     Re-picked on the same 30 s tick, so birthdays and new hires roll over at
     Manila midnight. */
  const hasBulletins =
    layout.bulletins.some(isVisible) ||
    (rotating && Object.values(rotationLayouts).some((other) => other.bulletins.some(isVisible)));
  const [albums, setAlbums] = useState([]);
  useEffect(() => (hasBulletins && !usePublished ? subscribeStaff(setStaff) : undefined), [hasBulletins, usePublished]);
  useEffect(() => (hasBulletins ? subscribeAlbums(setAlbums) : undefined), [hasBulletins]);
  const bulletinData = useMemo(
    () => ({ staff, candidates: rawCandidates, announcements: rawAnnouncements, albums }),
    [staff, rawCandidates, rawAnnouncements, albums]
  );
  const bulletinNow = nowKey(new Date(announcementsNow));

  useEffect(() => {
    if (isExport || rotating) return undefined;
    return usePublished ? subscribeBoardLayout(setLayout, board) : subscribeDraftLayout(setLayout, board);
  }, [usePublished, isExport, rotating, board]);

  /* Each turn: after its seconds, fade out (600 ms), move to the next board
     that has something to show, fade back in. A board with nothing is
     skipped; if none has anything, the first step shows. */
  const hasContentRef = useRef(null);
  hasContentRef.current = (name) =>
    boardHasContent({
      board: name,
      layout: rotationLayouts[name],
      candidates: rawCandidates,
      bulletinData,
      settings: boardSettings,
      now: bulletinNow,
    });
  const stepSeconds = step.seconds;
  useEffect(() => {
    if (!rotating) return undefined;
    let fadeTimer;
    const timer = window.setTimeout(() => {
      const next = nextRotationBoard(rotation.steps, stepIndex, hasContentRef.current);
      if (next === stepIndex) {
        setTurn((count) => count + 1);
        return;
      }
      setFading(true);
      fadeTimer = window.setTimeout(() => {
        setStepIndex(next);
        setFading(false);
      }, 600);
    }, stepSeconds * 1000);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(fadeTimer);
      setFading(false); // a settings change mid-fade must never leave the board dark
    };
  }, [rotating, stepIndex, stepSeconds, turn, stepBoards]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (stepIndex >= rotation.steps.length) setStepIndex(0);
  }, [stepIndex, rotation.steps.length]);

  /*
   * The board holds a 16:9 frame so that what the editor's canvas shows is
   * exactly what paints here. On a screen that is not 16:9 that leaves bars
   * top and bottom (or at the sides), which is the right trade while an
   * admin is designing against the canvas - but wrong on the display itself,
   * where the board should use the whole screen. So the lock is lifted only
   * in fullscreen: windowed, the canvas and the board still agree.
   */
  const [isFullscreen, setIsFullscreen] = useState(false);

  /*
   * A phone held upright is the one shape this board cannot use. It is 16:9,
   * so on a 390x844 screen it collapses to a 390x219 strip with 625px of
   * dead space and type down at 5px - unreadable.
   *
   * Turning it a quarter turn, the way a video player does, lets the same
   * 16:9 frame span the long side of the screen: roughly 1.8x the size with
   * nothing wasted, and one design rather than two. A phone already in
   * landscape fits the board and is left alone; turning the handset also
   * drops this, since the orientation query stops matching.
   */
  const [isPhonePortrait, setIsPhonePortrait] = useState(false);

  useEffect(() => {
    // the dashboard's small embedded preview is its own fixed shape
    if (isPreviewEmbed || typeof window.matchMedia !== "function") return;

    const query = window.matchMedia("(orientation: portrait) and (max-width: 820px)");
    const sync = () => setIsPhonePortrait(query.matches);

    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [isPreviewEmbed]);

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(document.fullscreenElement));
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  /* Nothing else on the board means anything until the first candidate
     snapshot lands, so the loading state is its own screen - just the
     mark, spinning - rather than a skeleton of a board that isn't
     there yet. */
  if (loading) {
    return (
      <main
        className="grid h-dvh place-items-center bg-[#0b0102]"
      >
        <img
          src="/visual/HILLC-Petals.png"
          alt=""
          className="w-[12vw] max-w-[140px] min-w-[56px] animate-[board-loading-spin_1.6s_linear_infinite] drop-shadow-[0_0_18px_rgba(162,29,27,0.6)] motion-reduce:[animation-duration:2.4s]"
        />
      </main>
    );
  }

  /*
   * The board is one free-form surface: every entry in layerOrder paints in
   * that order, the candidate board and the announcement strip included.
   * Nothing is pinned to a column any more, so an element sits exactly
   * where the editor put it.
   */

  /* The candidate board, as a positioned and sized box. */
  function renderCandidatesLayer() {
    if (board === "bulletin") return null; // the Bulletin board has no people box
    const box = layout.candidates;
    if (!isVisible(box) || !scrollsCards(box, board)) return null;
    if (boardSettings.hideEmptyCandidates && candidates.length === 0) return null;

    return (
      <div
        key="candidates"
        className="absolute"
        style={withOpacity({
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.width}%`,
          height: `${box.height}%`,
          transform: "translate(-50%, -50%)",
        }, box)}
      >
        <CandidateBoard
          candidates={candidates}
          perRow={box.perRow ?? 2}
          secondsPerCard={box.secondsPerCard ?? 4}
          look={normalizeCardSettings(box)}
          detailField={DETAIL_FIELD[board]}
          emptyText={EMPTY_TEXT[board]}
          showTime={board === "candidates" && box.showTime}
          barColorsFor={box.departmentColors ? (c) => departmentColor(c.department, departments) : null}
        />
      </div>
    );
  }

  /* The announcement strip, as a positioned, resizable box - the bordered
     banner fills it (width and height alike), rather than just hugging its
     own text, so dragging its corner in the editor has a visible effect. */
  function renderAnnouncementsLayer() {
    const box = layout.announcements;
    if (!isVisible(box) || announcements.length === 0) return null;

    return (
      <div
        key="announcements"
        className="absolute flex items-center justify-center"
        style={withOpacity({
          left: `${box.x}%`,
          top: `${box.y}%`,
          width: `${box.width}%`,
          height: `${box.height}%`,
          transform: "translate(-50%, -50%)",
        }, box)}
      >
        <AnnouncementBanner
          key={announcements[currentAnnouncement]?.id}
          className="animate-[fadeIn_.7s_ease-in-out]"
          message={announcements[currentAnnouncement]?.message}
          style={resolveAnnouncementStyle(announcementStyle)}
          showIcon={announcementStyle.showIcon}
          icon={announcementStyle.icon}
          background={announcementStyle.background}
        />
      </div>
    );
  }

  /* A soft gold rule - fading at both ends rather than a flat border. */
  function renderDividerLayer(id) {
    const divider = layout.dividers.find((item) => item.id === id);
    if (!divider || !isVisible(divider)) return null;

    const vertical = divider.orientation !== "horizontal";

    return (
      <div
        key={divider.id}
        aria-hidden="true"
        className="absolute"
        style={withOpacity({
          left: `${divider.x}%`,
          top: `${divider.y}%`,
          width: vertical ? `${divider.thickness}px` : `${divider.length}%`,
          height: vertical ? `${divider.length}%` : `${divider.thickness}px`,
          transform: "translate(-50%, -50%)",
          background: `linear-gradient(to ${
            vertical ? "bottom" : "right"
          }, transparent, rgba(201,160,60,0.55) 18%, rgba(201,160,60,0.75) 50%, rgba(201,160,60,0.55) 82%, transparent)`,
          boxShadow: "0 0 10px rgba(201,160,60,0.28)",
        }, divider)}
      />
    );
  }

  /* One card slot, when the box doesn't scroll: the person it holds today,
     or nothing - an empty slot is left off the TV. */
  function renderCardLayer(id) {
    if (board === "bulletin") return null;
    const box = layout.candidates;
    if (scrollsCards(box, board)) return null;
    const slots = assignSlots(layout.cards, candidates, {
      order: box.cardOrder,
      showMore: box.showMore,
      recentre: box.recentre,
    });
    const slot = slots.find(({ card }) => card.id === id);
    if (!slot) return null;

    // nobody today: one empty message, centred across the area the slots cover
    if (!slot.person && !slot.more) {
      if (candidates.length || slot !== slots[0] || boardSettings.hideEmptyCandidates) return null;
      const left = Math.min(...slots.map(({ card }) => card.x - card.width / 2));
      const right = Math.max(...slots.map(({ card }) => card.x + card.width / 2));
      const y = slots.reduce((sum, { card }) => sum + card.y, 0) / slots.length;
      return (
        <div
          key={id}
          className="absolute text-center text-[clamp(11px,1.3vw,14px)] text-[#f0d689]"
          style={{ left: `${left}%`, width: `${right - left}%`, top: `${y}%`, transform: "translateY(-50%)" }}
        >
          {EMPTY_TEXT[board]}
        </div>
      );
    }

    const shown = slots.filter((s) => s.person || s.more);
    // keyed by who it shows, so a new person in the slot plays the entrance again
    return (
      <div
        key={`${id}:${slot.person?.id ?? `more${slot.more}`}`}
        className="absolute"
        style={{
          ...withOpacity(cardSlotStyle(slot.card), slot.card),
          ...entranceStyle(box.entrance, shown.indexOf(slot)),
        }}
      >
        <CandidateCard
          candidate={slot.person ?? {}}
          more={slot.more}
          look={slotLook(box, slot.card)}
          showTime={board === "candidates" && box.showTime}
          detailField={DETAIL_FIELD[board]}
          barColors={box.departmentColors && slot.person ? departmentColor(slot.person.department, departments) : null}
        />
      </div>
    );
  }

  function renderLayer(entry) {
    if (entry.kind === "divider") return renderDividerLayer(entry.id);
    if (entry.kind === "card") return renderCardLayer(entry.id);
    if (entry.kind === "candidates") return renderCandidatesLayer();
    if (entry.kind === "announcements") return renderAnnouncementsLayer();

    if (entry.kind === "bulletin") {
      const box = layout.bulletins.find((item) => item.id === entry.id);
      if (!box || !isVisible(box)) return null;
      const items = bulletinItems(box.shows, bulletinData, bulletinNow, groupsBirthdays(box));
      // an empty box stays off the TV altogether, frame included
      if (!items.length) return null;
      return (
        <div key={box.id} className="absolute" style={withOpacity(bulletinBoxStyle(box), box)}>
          <BulletinBox box={box} items={items} departments={departments} />
        </div>
      );
    }

    if (entry.kind === "shape") {
      const shape = layout.shapes.find((item) => item.id === entry.id);
      if (!shape || !isVisible(shape)) return null;
      return (
        <div key={shape.id} className="absolute" style={withOpacity(resolveShapeStyle(shape), shape)}>
          {isZigzag(shape) ? (
            <ZigzagRule
              color={shape.stroke.color}
              width={shape.stroke.width}
              peaks={shape.peaks}
            />
          ) : isCarousel(shape) ? (
            <PhotoCarousel
              photos={shape.photos}
              direction={shape.animation.direction}
              speed={shape.animation.speed}
              fit={shape.fill.fit}
            />
          ) : (
            <>
              {shape.fill.type === "image" && <PhotoAdjuster fill={shape.fill} />}
              {shape.fill.type === "video" && <VideoAdjuster fill={shape.fill} />}
            </>
          )}
        </div>
      );
    }

    if (entry.kind === "logo") {
      if (!isVisible(layout.logo)) return null;
      return (
        <img
          key="logo"
          src={layout.logo.url || "/visual/logo.png"}
          alt="Hyacinth"
          style={{
            ...scaledPositionStyle(layout.logo, LOGO_BASE_WIDTH),
            ...resolveAnimationCss(layout.logo.animation),
            ...withOpacity({ filter: "drop-shadow(0 4px 14px rgba(0,0,0,.55))" }, layout.logo),
          }}
          className="absolute h-auto"
        />
      );
    }

    if (entry.kind === "image") {
      const image = layout.images.find((item) => item.id === entry.id);
      if (!image || !isVisible(image)) return null;
      return (
        <img
          key={image.id}
          src={image.url}
          alt=""
          style={{
            ...scaledPositionStyle(image, PHOTO_BASE_WIDTH),
            ...resolveAnimationCss(image.animation),
            ...mediaStrokeCss(image.stroke, image.scale),
            boxSizing: "border-box",
            ...withOpacity({ filter: "drop-shadow(0 4px 14px rgba(0,0,0,.45))" }, image),
          }}
          className="absolute h-auto"
        />
      );
    }

    if (entry.kind === "video") {
      const video = layout.videos.find((item) => item.id === entry.id);
      if (!video || !isVisible(video)) return null;
      return (
        <video
          key={video.id}
          src={video.url}
          style={{
            ...scaledPositionStyle(video, PHOTO_BASE_WIDTH),
            ...resolveAnimationCss(video.animation),
            ...mediaStrokeCss(video.stroke, video.scale),
            boxSizing: "border-box",
            ...withOpacity({ filter: "drop-shadow(0 4px 14px rgba(0,0,0,.45))" }, video),
          }}
          className="absolute h-auto"
          autoPlay
          loop
          muted
          playsInline
        />
      );
    }

    if (entry.kind === "text") {
      const text = layout.texts.find((item) => item.id === entry.id);
      if (!text || !isVisible(text)) return null;
      return (
        <p
          key={text.id}
          style={{
            ...positionStyle(text),
            ...withOpacity(resolveTextStyle(text), text),
            ...resolveAnimationCss(text.animation),
          }}
          className="absolute"
        >
          <TextContent text={text} />
        </p>
      );
    }

    return null;
  }


  return (
    <main
      className={`
        relative
        grid
        h-dvh
        place-items-center
        overflow-hidden
        bg-[#0b0102]
      `}
    >

      <video
        className={`
          pointer-events-none
          absolute
          inset-0
          z-0
          h-full
          w-full
          object-cover
          opacity-75
        `}
        src="/visual/bg.mp4"
        autoPlay
        loop
        muted
        playsInline
        aria-hidden="true"
      />

      <div
        aria-hidden
        className={`
          pointer-events-none
          absolute
          inset-0
          z-[1]
          bg-black/25
        `}
      />

      <FullscreenSwitch />

      {/*
        Offline: the board keeps showing its last data (Firestore keeps a copy),
        and a small dim dot in the corner says it is waiting to reconnect -
        enough for an admin walking past, nothing a visitor would read into.
      */}
      {!online && !isExport && !isPreviewEmbed && (
        <span
          className="pointer-events-none absolute bottom-3 right-3 z-[60] h-2.5 w-2.5 animate-pulse rounded-full bg-[#d7b75b]/70 motion-reduce:animate-none"
          role="status"
          aria-label="Offline - reconnecting"
          title="Offline - reconnecting"
        />
      )}

      {/*
        A permanent, impossible-to-miss label while this is the draft
        preview - it renders through the exact same code as the real
        board, so nothing else on screen marks it as not-yet-published.
      */}
      {!usePublished && !isExport && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-[60] flex justify-center"
          aria-hidden="true"
        >
          <span className="mt-2 rounded-full border border-[#f4ca5d]/50 bg-black/70 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#f4ca5d]">
            Draft preview · not yet published
          </span>
        </div>
      )}

      {/* Falling embers */}

      {SPARK_LAYERS.map(
        (layer, i) =>
          [0, -1000].map((top) => (
            <div
              key={`sparks-${i}-${top}`}
              aria-hidden
              className={`
                pointer-events-none
                absolute
                left-1/2
                -ml-[800px]
                h-px
                w-px
                rounded-full
                motion-reduce:animate-none
                ${layer.animation}
              `}
              style={{
                top,
                boxShadow:
                  layer.shadow,
              }}
            />
          ))
      )}

      {/*
        The board itself. It marks itself as the container-query basis, so an
        element's cqw/cqh sizing is relative to the whole board rather than
        to a column of it.

        Windowed, it holds a centered 16:9 frame - the same ratio as the
        editor's canvas - so an element sits at the same spot in both, and
        the video shows through the bars on a screen of another shape.
        Fullscreen it takes the whole screen instead, because bars on the
        display are just wasted wall. Every element is positioned as a
        percentage of the board, so they all move with it; on a 16:10 screen
        that means the design stands about 11% taller than the canvas shows
        it, which is the cost of using the full height.
      */}

      <div
        style={{
          containerType: "size",
          opacity: rotating && fading ? 0 : 1,
          transition: "opacity 600ms ease",
          ...(isPhonePortrait
            ? {
                /* width and height swap which viewport axis they measure
                   against, so the board's long edge runs down the screen's */
                width: "min(100dvh, 100dvw * 16 / 9)",
                height: "min(100dvw, 100dvh * 9 / 16)",
                /*
                 * Turned sideways the board is wider than the screen, and
                 * `margin: auto` cannot centre a box that overflows its
                 * container - the auto margins resolve to zero and it hangs
                 * off one edge. Pinning the centre and pulling back by half
                 * its own size centres it whatever its size.
                 */
                inset: "auto",
                left: "50%",
                top: "50%",
                margin: 0,
                transform: "translate(-50%, -50%) rotate(90deg)",
              }
            : {
                width: isFullscreen ? "100dvw" : "min(100dvw, 100dvh * 16 / 9)",
                height: isFullscreen ? "100dvh" : "min(100dvh, 100dvw * 9 / 16)",
              }),
        }}
        className="absolute inset-0 z-[2] m-auto overflow-hidden"
      >
        {layout.layerOrder.map(renderLayer)}
      </div>
    </main>
  );
}
