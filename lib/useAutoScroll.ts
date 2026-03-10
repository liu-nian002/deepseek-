import { useRef, useEffect } from "react";

/**
 * 智能自动滚动 hook
 * - 用户在底部时：每次 dep 变化自动滚到底部
 * - 用户往上滑查看历史时：不强制滚动
 * - 用户手动滚回底部：恢复自动滚
 */
export function useAutoScroll(dep: unknown) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);

  // 监听 scroll 事件，实时判断是否在底部
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    function onScroll() {
      const { scrollTop, scrollHeight, clientHeight } = el!;
      // 距底部 60px 以内视为"在底部"
      isAtBottomRef.current = scrollHeight - scrollTop - clientHeight < 60;
    }

    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  // dep 变化时，只有在底部才自动滚
  useEffect(() => {
    if (!isAtBottomRef.current) return;
    const el = containerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [dep]); // eslint-disable-line react-hooks/exhaustive-deps

  // 暴露强制滚底方法（发送新消息时调用）
  function scrollToBottom() {
    const el = containerRef.current;
    if (!el) return;
    isAtBottomRef.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }

  return { containerRef, scrollToBottom };
}
