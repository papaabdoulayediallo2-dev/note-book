import browser3d from '../../../assets/arch-icons-3d/browser.webp';
import cache3d from '../../../assets/arch-icons-3d/cache.webp';
import card3d from '../../../assets/arch-icons-3d/card.webp';
import cart3d from '../../../assets/arch-icons-3d/cart.webp';
import cdn3d from '../../../assets/arch-icons-3d/cdn.webp';
import cloud3d from '../../../assets/arch-icons-3d/cloud.webp';
import code3d from '../../../assets/arch-icons-3d/code.webp';
import control3d from '../../../assets/arch-icons-3d/control.webp';
import database3d from '../../../assets/arch-icons-3d/database.webp';
import docker3d from '../../../assets/arch-icons-3d/docker.webp';
import laptop3d from '../../../assets/arch-icons-3d/laptop.webp';
import lb3d from '../../../assets/arch-icons-3d/lb.webp';
import lock3d from '../../../assets/arch-icons-3d/lock.webp';
import mobile3d from '../../../assets/arch-icons-3d/mobile.webp';
import monitor3d from '../../../assets/arch-icons-3d/monitor.webp';
import proxyHex3d from '../../../assets/arch-icons-3d/proxy_hex.webp';
import queue3d from '../../../assets/arch-icons-3d/queue.webp';
import server3d from '../../../assets/arch-icons-3d/server.webp';
import shield3d from '../../../assets/arch-icons-3d/shield.webp';
import user3d from '../../../assets/arch-icons-3d/user.webp';
import { type Icon3dKey, register3dIconUrls } from '../systemDesign/algoSystemDesignIconLoader';

export const ARCH_3D_ICON_URLS: Record<Icon3dKey, string> = {
  browser: browser3d,
  cache: cache3d,
  card: card3d,
  cart: cart3d,
  cdn: cdn3d,
  cloud: cloud3d,
  code: code3d,
  control: control3d,
  database: database3d,
  docker: docker3d,
  laptop: laptop3d,
  lb: lb3d,
  lock: lock3d,
  mobile: mobile3d,
  monitor: monitor3d,
  proxy_hex: proxyHex3d,
  queue: queue3d,
  server: server3d,
  shield: shield3d,
  user: user3d,
};

register3dIconUrls(ARCH_3D_ICON_URLS);
