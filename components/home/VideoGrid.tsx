"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import CategoryFilter from "@/components/home/CategoryFilter";
import EmptyState from "@/components/home/EmptyState";
import ShortsShelf from "@/components/home/ShortsShelf";
import VideoCard from "@/components/home/VideoCard";
import {
  REGION_CHANGE_EVENT,
  parseRegionCookie,
} from "@/components/local/region-cookie";
import { Button, ErrorState } from "@/components/ui";
import { LAUNCH_CITY } from "@/config/hubli-dharwad";
import { getRegionBySlug } from "@/config/regions";
import {
  filterPublicHomeVideos,
  isPublicHomeVideo,
  matchesCategory,
  type FeedVideo,
  type HomeFeedMode,
} from "@/features/videos";

const FEED_MODE_STORAGE_KEY = "veyro:home-feed-mode";
const FEED_MODE_CHANGE_EVENT = "veyro:home-feed-mode-change";
const LATEST_PAGE_SIZE = 20;

function subscribeFeedMode(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(FEED_MODE_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(FEED_MODE_CHANGE_EVENT, onStoreChange);
  };
}

function getClientFeedModeSnapshot(): HomeFeedMode {
  try {
    const saved = window.localStorage.getItem(FEED_MODE_STORAGE_KEY);
    if (saved === "for_you" || saved === "latest") {
      return saved;
    }
  } catch {
    // Ignore storage access failures cleanly in restricted browsers.
  }
  return "for_you";
}

function getServerFeedModeSnapshot(): HomeFeedMode {
  return "for_you";
}

type Props = {
  videos: FeedVideo[];
  followingVideos?: FeedVideo[];
  isSignedIn?: boolean;
  latestVideos?: FeedVideo[];
  latestHasMore?: boolean;
  trendingVideos?: FeedVideo[];
  trendingUsedFallback?: boolean;
  trendingLoadError?: boolean;
  shorts?: FeedVideo[];
  nearYouSlot?: ReactNode;
  recommendedSubtitle?: string;
  loadError?: boolean;
  searchQuery?: string;
  initialRegionSlug?: string | null;
};

function subscribeRegion(onStoreChange: () => void) {
  window.addEventListener(REGION_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener(REGION_CHANGE_EVENT, onStoreChange);
  };
}

function getClientRegionSnapshot(): string | null {
  return parseRegionCookie(document.cookie);
}

function isLatestResponsePayload(
  value: unknown,
): value is { videos: FeedVideo[]; hasMore: boolean; page: number } {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return Array.isArray(record.videos) && typeof record.hasMore === "boolean";
}

function mergeUniqueVideos(
  existing: readonly FeedVideo[],
  incoming: readonly FeedVideo[],
): FeedVideo[] {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }
  return merged;
}

function sortByNewest(videos: readonly FeedVideo[]): FeedVideo[] {
  return [...videos].sort((a, b) => {
    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return (Number.isFinite(timeB) ? timeB : 0) - (Number.isFinite(timeA) ? timeA : 0);
  });
}

export default function VideoGrid({
  videos,
  followingVideos = [],
  isSignedIn = false,
  latestVideos,
  latestHasMore = false,
  trendingVideos = [],
  trendingUsedFallback = false,
  trendingLoadError = false,
  shorts = [],
  nearYouSlot,
  recommendedSubtitle = "Recent uploads picked by region, language, and freshness",
  loadError = false,
  searchQuery = "",
  initialRegionSlug = null,
}: Props) {
  const router = useRouter();
  const [category, setCategory] = useState("All");
  const [chipBarVisible, setChipBarVisible] = useState(true);
  const chipBarFocusedRef = useRef(false);
  const lastScrollYRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    function handleScroll() {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        const currentY = window.scrollY;
        const delta = currentY - lastScrollYRef.current;

        if (currentY <= 16 || chipBarFocusedRef.current) {
          setChipBarVisible(true);
        } else if (delta > 8) {
          setChipBarVisible(false);
        } else if (delta < -8) {
          setChipBarVisible(true);
        }

        lastScrollYRef.current = currentY;
      });
    }

    lastScrollYRef.current = window.scrollY;
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);
  const feedMode = useSyncExternalStore(
    subscribeFeedMode,
    getClientFeedModeSnapshot,
    getServerFeedModeSnapshot,
  );

  const initialLatestSafe = useMemo(
    () => filterPublicHomeVideos(latestVideos ?? videos),
    [latestVideos, videos],
  );

  const [extraLatestState, setExtraLatestState] = useState<{
    base: FeedVideo[];
    extra: FeedVideo[];
    page: number;
    hasMore: boolean;
  } | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState("");

  const activeExtra =
    extraLatestState && extraLatestState.base === initialLatestSafe
      ? extraLatestState
      : null;

  const pagedLatest = useMemo(
    () =>
      activeExtra
        ? mergeUniqueVideos(initialLatestSafe, activeExtra.extra)
        : initialLatestSafe,
    [activeExtra, initialLatestSafe],
  );
  const currentLatestPage = activeExtra?.page ?? 1;
  const hasMoreLatest = activeExtra ? activeExtra.hasMore : latestHasMore;

  function handleFeedModeChange(nextMode: HomeFeedMode) {
    try {
      window.localStorage.setItem(FEED_MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore storage access failures cleanly in restricted browsers.
    }
    window.dispatchEvent(new CustomEvent(FEED_MODE_CHANGE_EVENT));
  }

  const viewerRegionSlug = useSyncExternalStore(
    subscribeRegion,
    getClientRegionSnapshot,
    () => initialRegionSlug,
  );
  const viewerDistrict = getRegionBySlug(viewerRegionSlug);

  const recommendedList = useMemo(
    () => filterPublicHomeVideos(videos).slice(0, LATEST_PAGE_SIZE),
    [videos],
  );

  const trendingList = useMemo(
    () => filterPublicHomeVideos(trendingVideos),
    [trendingVideos],
  );

  const searchResults = useMemo(
    () =>
      videos.filter(
        (item) => item.status === "ready" && item.visibility === "public",
      ),
    [videos],
  );

  const followingList = useMemo(
    () => filterPublicHomeVideos(followingVideos),
    [followingVideos],
  );

  const mobileFeedList = useMemo(
    () => mergeUniqueVideos(recommendedList, pagedLatest),
    [pagedLatest, recommendedList],
  );

  const filteredCategoryVideos = useMemo(() => {
    if (category === "All") {
      return [];
    }

    if (category === "Following") {
      return followingList;
    }

    if (category.startsWith("Trending in ")) {
      return trendingList;
    }

    const basePool = mergeUniqueVideos(recommendedList, pagedLatest);
    const matching = basePool.filter((video) => {
      if (!isPublicHomeVideo(video)) return false;

      if (category === "Local Events") {
        const cat = (video.category ?? "").toLowerCase();
        const tags = (video.tags ?? []).join(" ").toLowerCase();
        return (
          cat.includes("event") ||
          cat.includes("local") ||
          tags.includes("event") ||
          tags.includes("local") ||
          Boolean(video.region)
        );
      }

      return matchesCategory(video, category);
    });

    return feedMode === "latest" ? sortByNewest(matching) : matching;
  }, [category, feedMode, followingList, pagedLatest, recommendedList, trendingList]);

  async function handleLoadMoreLatest() {
    if (isLoadingMore || !hasMoreLatest) return;

    const nextPage = currentLatestPage + 1;
    setIsLoadingMore(true);
    setLoadMoreError(null);
    setLiveStatus("Loading more latest videos...");

    try {
      const response = await fetch(
        `/api/videos?page=${nextPage}&limit=${LATEST_PAGE_SIZE}`,
        { cache: "no-store" },
      );

      if (!response.ok) {
        throw new Error("Could not load more videos.");
      }

      const payload: unknown = await response.json();
      if (!isLatestResponsePayload(payload)) {
        throw new Error("Unexpected response from feed API.");
      }

      const nextItems = filterPublicHomeVideos(payload.videos);
      setExtraLatestState((prev) => ({
        base: initialLatestSafe,
        extra:
          prev && prev.base === initialLatestSafe
            ? mergeUniqueVideos(prev.extra, nextItems)
            : nextItems,
        page: nextPage,
        hasMore: payload.hasMore,
      }));
      setLiveStatus(
        nextItems.length > 0
          ? `Loaded ${nextItems.length} more ${nextItems.length === 1 ? "video" : "videos"}.`
          : "No more videos to load.",
      );
    } catch {
      setLoadMoreError("Could not load more videos. Please try again.");
      setLiveStatus("Failed to load more videos.");
    } finally {
      setIsLoadingMore(false);
    }
  }

  function resetFilters() {
    setCategory("All");
    handleFeedModeChange("for_you");

    if (searchQuery) {
      router.push("/");
    }
  }

  const isTrendingView = category.startsWith("Trending in ");

  return (
    <section id="video-discovery" className="scroll-mt-20">
      {!searchQuery && category === "All" && (
        <h1 className="sr-only">Discover videos on VEYRO</h1>
      )}

      {/* Sticky chip bar (auto-hides on mobile scroll down via transform only; reveals on scroll up/top/focus) */}
      <div
        onFocusCapture={() => {
          chipBarFocusedRef.current = true;
          setChipBarVisible(true);
        }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            chipBarFocusedRef.current = false;
          }
        }}
        className={`sticky top-14 z-20 -mx-4 mb-4 border-b border-white/[0.06] bg-veyro-bg px-4 py-2.5 transition-transform duration-200 motion-reduce:transition-none sm:-mx-6 sm:px-6 lg:top-16 lg:mb-5 lg:translate-y-0 ${
          chipBarVisible ? "translate-y-0" : "-translate-y-full"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CategoryFilter
            activeCategory={category}
            onCategoryChange={setCategory}
            districtName={viewerDistrict?.nameEn ?? null}
            isSignedIn={isSignedIn}
          />

          <div
            role="group"
            aria-label="Feed ordering mode"
            className="hidden min-h-10 shrink-0 items-center rounded-pill border border-white/10 bg-veyro-surface p-0.5 text-xs lg:inline-flex"
          >
            <button
              type="button"
              onClick={() => handleFeedModeChange("for_you")}
              aria-pressed={feedMode === "for_you"}
              className={`min-h-9 rounded-pill px-3.5 py-1.5 font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                feedMode === "for_you"
                  ? "bg-veyro-bg font-semibold text-white"
                  : "text-veyro-muted hover:text-white"
              }`}
            >
              For You
            </button>

            <span aria-hidden="true" className="px-0.5 text-white/15">
              |
            </span>

            <button
              type="button"
              onClick={() => handleFeedModeChange("latest")}
              aria-pressed={feedMode === "latest"}
              className={`min-h-9 rounded-pill px-3.5 py-1.5 font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                feedMode === "latest"
                  ? "bg-veyro-bg font-semibold text-white"
                  : "text-veyro-muted hover:text-white"
              }`}
            >
              Latest
            </button>
          </div>
        </div>
      </div>

      {/* Search results mode */}
      {searchQuery ? (
        <section aria-label="Search results">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <h1 className="text-lg font-bold text-white sm:text-xl">
              Results for &ldquo;{searchQuery}&rdquo;
            </h1>
            <p className="text-xs text-veyro-muted">
              {searchResults.length}{" "}
              {searchResults.length === 1 ? "video" : "videos"}
            </p>
          </div>

          {loadError ? (
            <ErrorState
              title="Unable to load search results"
              message="Search results could not be loaded. Please try again shortly."
            />
          ) : searchResults.length === 0 ? (
            <EmptyState
              onReset={resetFilters}
              title={`No results for "${searchQuery}"`}
              message="Try a different search term or clear your filters."
            />
          ) : (
            <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {searchResults.map((video, index) => (
                <VideoCard key={video.id} video={video} priority={index < 3} />
              ))}
            </div>
          )}
        </section>
      ) : category !== "All" ? (
        /* Category chip filtered view */
        <section aria-label={category}>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-lg font-bold text-white sm:text-xl">
                {category}
              </h1>
              {isTrendingView && (
                <p className="mt-0.5 text-xs text-veyro-muted">
                  {trendingUsedFallback && viewerDistrict
                    ? `No uploads in ${viewerDistrict.nameEn} in the last 30 days yet — showing top videos from ${viewerDistrict.nameEn}`
                    : "Most viewed in the last 30 days"}
                </p>
              )}
            </div>

            <p className="text-xs text-veyro-muted">
              {filteredCategoryVideos.length}{" "}
              {filteredCategoryVideos.length === 1 ? "video" : "videos"}
            </p>
          </div>

          {(isTrendingView ? trendingLoadError : loadError) ? (
            <ErrorState
              title={`Unable to load ${category}`}
              message="This feed could not be loaded right now. Please try again."
            />
          ) : filteredCategoryVideos.length === 0 ? (
            <EmptyState
              onReset={resetFilters}
              title={
                isTrendingView && viewerDistrict
                  ? `No trending videos in ${viewerDistrict.nameEn} yet`
                  : `No videos in ${category}`
              }
              message={
                isTrendingView
                  ? "Videos published in your district will appear here as viewers watch."
                  : "Try another category or switch back to All."
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCategoryVideos.map((video, index) => (
                <VideoCard key={video.id} video={video} priority={index < 3} />
              ))}
            </div>
          )}
        </section>
      ) : (
        /* Default sectioned Home layout: desktop sections (lg+) & single-column mobile feed (< lg) */
        <>
          <div className="hidden lg:block">
            {/* (a) Happening in {district} — rendered only when multi-district mode is enabled */}
            {LAUNCH_CITY.multiDistrictEnabled && nearYouSlot}

            {feedMode === "for_you" ? (
              <>
                {/* (b) Recommended for you */}
                <section aria-label="Recommended for you" className="mb-8">
                  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-white sm:text-xl">
                        Recommended for you
                      </h2>
                      <p className="mt-0.5 text-xs text-veyro-muted">
                        {recommendedSubtitle}
                      </p>
                    </div>

                    <p className="text-xs text-veyro-muted">
                      {recommendedList.length}{" "}
                      {recommendedList.length === 1 ? "video" : "videos"} shown
                    </p>
                  </div>

                  {loadError && recommendedList.length === 0 ? (
                    <ErrorState
                      title="Unable to load recommendations"
                      message="The video feed could not be loaded. Please try again later."
                    />
                  ) : recommendedList.length === 0 ? (
                    <EmptyState
                      title="No videos available yet"
                      message="New videos will appear here when creators publish them."
                    />
                  ) : (
                    <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
                      {recommendedList.map((video, index) => (
                        <VideoCard
                          key={video.id}
                          video={video}
                          priority={!viewerDistrict && index < 3}
                        />
                      ))}
                    </div>
                  )}
                </section>

                {/* (c) Veyro Shorts */}
                <ShortsShelf shorts={shorts} />

                {/* (d) Latest grid with 20/page pagination */}
                <LatestSection
                  videos={pagedLatest}
                  hasMore={hasMoreLatest}
                  isLoadingMore={isLoadingMore}
                  loadError={loadError}
                  loadMoreError={loadMoreError}
                  liveStatus={liveStatus}
                  onLoadMore={handleLoadMoreLatest}
                />
              </>
            ) : (
              <>
                {/* Latest-first mode: Latest right after regional shelf, then Shorts */}
                <LatestSection
                  videos={pagedLatest}
                  hasMore={hasMoreLatest}
                  isLoadingMore={isLoadingMore}
                  loadError={loadError}
                  loadMoreError={loadMoreError}
                  liveStatus={liveStatus}
                  onLoadMore={handleLoadMoreLatest}
                  prioritizeTopRow={!viewerDistrict}
                />

                <ShortsShelf shorts={shorts} />
              </>
            )}
          </div>

          {/* Mobile single-column edge-to-edge feed (Shorts shelf after card 4, no district section) */}
          <div className="lg:hidden">
            {loadError && mobileFeedList.length === 0 ? (
              <ErrorState
                title="Unable to load feed"
                message="The video feed could not be loaded. Please try again later."
              />
            ) : mobileFeedList.length === 0 ? (
              <EmptyState
                title="No videos available yet"
                message="New videos will appear here when creators publish them."
              />
            ) : (
              <div className="flex flex-col gap-6">
                {mobileFeedList.slice(0, 4).map((video, index) => (
                  <VideoCard
                    key={`m-${video.id}`}
                    video={video}
                    priority={index === 0}
                  />
                ))}

                <ShortsShelf shorts={shorts} />

                {mobileFeedList.slice(4).map((video) => (
                  <VideoCard key={`m-${video.id}`} video={video} />
                ))}

                {hasMoreLatest && (
                  <div className="flex justify-center pt-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleLoadMoreLatest}
                      disabled={isLoadingMore}
                      className="min-h-11 rounded-pill px-6"
                    >
                      {isLoadingMore ? "Loading..." : "Load more"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function LatestSection({
  videos,
  hasMore,
  isLoadingMore,
  loadError,
  loadMoreError,
  liveStatus,
  onLoadMore,
  prioritizeTopRow = false,
}: {
  videos: FeedVideo[];
  hasMore: boolean;
  isLoadingMore: boolean;
  loadError: boolean;
  loadMoreError: string | null;
  liveStatus: string;
  onLoadMore: () => void;
  prioritizeTopRow?: boolean;
}) {
  return (
    <section
      aria-label="Latest videos"
      className="border-t border-white/[0.06] pt-7"
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white sm:text-xl">Latest</h2>
          <p className="mt-0.5 text-xs text-veyro-muted">
            Newest uploads from creators across VEYRO
          </p>
        </div>

        <p className="text-xs text-veyro-muted">
          {videos.length} {videos.length === 1 ? "video" : "videos"}
        </p>
      </div>

      {loadError && videos.length === 0 ? (
        <ErrorState
          title="Unable to load latest videos"
          message="The latest uploads feed could not be loaded right now."
        />
      ) : videos.length === 0 ? (
        <EmptyState
          title="No latest videos yet"
          message="Published creator videos will appear here newest first."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((video, index) => (
              <VideoCard
                key={video.id}
                video={video}
                priority={prioritizeTopRow && index < 3}
              />
            ))}
          </div>

          <p className="sr-only" aria-live="polite">
            {liveStatus}
          </p>

          {loadMoreError && (
            <p className="mt-5 text-center text-xs text-veyro-coral">
              {loadMoreError}
            </p>
          )}

          {hasMore && (
            <div className="mt-7 flex justify-center">
              <Button
                type="button"
                variant="secondary"
                onClick={onLoadMore}
                disabled={isLoadingMore}
                className="min-h-10 rounded-pill px-6"
              >
                {isLoadingMore ? "Loading..." : "Load more"}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
