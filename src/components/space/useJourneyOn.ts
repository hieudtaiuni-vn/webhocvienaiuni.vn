import { useEffect, useState } from 'react';

/**
 * v4.8: true khi đang trong chặng bay mở đầu (body[data-journey="on"]).
 * Lúc đó toàn bộ website bị ẩn, nên robot, vòng thẻ hologram... phải dừng vẽ để dồn sức cho cảnh bay.
 */
export function useJourneyOn() {
  const read = () => typeof document !== 'undefined' && document.body.dataset.journey === 'on';
  const [on, setOn] = useState(read);
  useEffect(() => {
    const mo = new MutationObserver(() => setOn(read()));
    mo.observe(document.body, { attributes: true, attributeFilter: ['data-journey'] });
    setOn(read());
    return () => mo.disconnect();
  }, []);
  return on;
}
