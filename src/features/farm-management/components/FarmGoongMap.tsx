/**
 * @file FarmGoongMap.tsx
 * @description Component bản đồ tương tác cho Quản lý Trang trại (hiển thị vị trí tâm & vẽ đa giác ranh giới trang trại).
 *
 * Kiến trúc & Luồng hoạt động chính:
 * 1. **Nạp SDK động theo cơ chế Dual-Engine (Ưu tiên Goong JS -> Dự phòng Leaflet)**:
 *    - Nếu đã cấu hình MapTiles Key (`VITE_GOONG_MAPTILES_KEY` hoặc `localStorage`), tự động tải động
 *      `@goongmaps/goong-js@1.0.9` (JS + CSS từ jsDelivr CDN) và khởi tạo bản đồ WebGL với style
 *      `goong_satellite.json` (vệ tinh) hoặc `goong_map_web.json` (đường phố).
 *    - Nếu chưa có MapTiles Key hoặc tải Goong JS lỗi, tự động fallback sang `Leaflet 1.9.4` (unpkg CDN)
 *      sử dụng nền ảnh vệ tinh Esri World Imagery / bản đồ đường phố OpenStreetMap.
 * 2. **Hai chế độ hoạt động (`editable`)**:
 *    - **Chế độ chỉ xem (`editable = false`)**: khóa kéo thả marker và click bản đồ; nếu trang trại có tọa độ tâm
 *      nhưng chưa lưu đa giác ranh giới (`boundary.length < 3`), tự động sinh khung đa giác mẫu minh họa.
 *    - **Chế độ chỉnh sửa (`editable = true`)**: mở thanh công cụ với 2 chế độ tương tác:
 *      + `pin` (Đặt tâm trang trại): click bản đồ hoặc kéo thả marker tâm -> cập nhật `(lat, lng)` và gọi
 *        `reverseGeocodeGoong` để tự động đồng bộ địa chỉ + Tỉnh/Quận/Phường về form cha.
 *      + `polygon` (Vẽ vùng trang trại): click từng điểm để tạo đỉnh đa giác, kéo thả từng đỉnh, tạo khung mẫu,
 *        hoàn tác đỉnh cuối hoặc xóa toàn bộ vùng; tự động tính diện tích thực tế (`m²` và `ha`).
 * 3. **Đồng bộ Props <-> Bản đồ & Quản lý vòng đời (Lifecycle)**:
 *    - Debounce 250ms khi tự động geocode theo `province/district/ward/address` lúc chưa có tọa độ.
 *    - Dùng các ref phản chiếu (`*Ref`) để tránh lỗi *stale closure* trong sự kiện native của Goong/Leaflet.
 *    - Dọn dẹp triệt để `map.remove()` khi component unmount hoặc khi đổi lớp nền `mapStyle` để tránh rò rỉ bộ nhớ WebGL.
 */

import { formatNumber as uiFormatNumber } from '../../../shared/format/formatters';
import { useLanguage } from '../../../shared/i18n/LanguageContext';
import { useEffect, useRef, useState } from 'react';
import {
  calculatePolygonAreaM2,
  findProvinceOption,
  generateSampleFarmPolygon,
  getGoongMaptilesKey,
  geocodeAddress,
  reverseGeocodeGoong,
  type GoongGeocodeResult,
  type LatLngPoint,
} from '../goongMapService';

// Khai báo mở rộng đối tượng `window` cho 2 thư viện bản đồ được nạp động qua thẻ <script> từ CDN
declare global {
  interface Window {
    /** Namespace toàn cục của Goong Map JS SDK (tương thích kiến trúc Mapbox/MapLibre GL JS). */
    goongjs?: any;
    /** Namespace toàn cục của thư viện bản đồ Leaflet (engine dự phòng). */
    L?: any;
  }
}

/**
 * Props đầu vào của component `FarmGoongMap`.
 */
export interface FarmGoongMapProps {
  /** Tên trang trại hiển thị trên popup của marker tâm. */
  farmName?: string;
  /** Địa chỉ chi tiết (số nhà, đường, ấp/thôn) dùng để hiển thị popup và geocode tự động. */
  address?: string;
  /** Tên Tỉnh/Thành phố đang chọn (dùng định vị bản đồ và hiển thị popup/footer). */
  province?: string;
  /** Tên Quận/Huyện đang chọn. */
  district?: string;
  /** Tên Phường/Xã đang chọn. */
  ward?: string;
  /** Vĩ độ tâm trang trại từ state/DB của component cha (`null`/`undefined` nếu chưa ghim). */
  latitude?: number | null;
  /** Kinh độ tâm trang trại từ state/DB của component cha. */
  longitude?: number | null;
  /** Mảng tọa độ các đỉnh tạo nên đa giác ranh giới trang trại (Polygon). */
  boundary?: LatLngPoint[];
  /** Cờ bật/tắt chế độ chỉnh sửa: `true` cho phép click/kéo marker & vẽ đa giác; `false` là chế độ chỉ xem (readOnly). */
  editable?: boolean;
  /** Chiều cao khung bản đồ tính bằng pixel (mặc định `380px`). */
  height?: number;
  /**
   * Callback báo ngược về component cha khi người dùng thay đổi tọa độ tâm (click bản đồ hoặc kéo thả marker).
   * Được gọi 2 nhịp khi đặt pin: nhịp 1 truyền ngay `(lat, lng, null)` để UI phản hồi tức thì,
   * nhịp 2 truyền kèm `reverseResult` sau khi gọi xong Goong Reverse Geocode API.
   */
  onLocationChange?: (lat: number, lng: number, reverseResult?: GoongGeocodeResult | null) => void;
  /** Callback báo ngược về component cha mỗi khi danh sách đỉnh đa giác ranh giới thay đổi. */
  onBoundaryChange?: (points: LatLngPoint[]) => void;
}

/** Tọa độ mặc định khi chưa có cả tọa độ trang trại lẫn Tỉnh/Thành phố (TP. Cần Thơ - trung tâm ĐBSCL). */
const DEFAULT_CENTER: LatLngPoint = { lat: 10.045162, lng: 105.746854 }; // TP. Cần Thơ

/**
 * Kiểm tra xem code có đang chạy trong môi trường unit test `jsdom` hay không.
 * Trong `jsdom` không hỗ trợ WebGL/tải CDN script ngoài nên cần bỏ qua việc khởi tạo bản đồ thật.
 */
function isTestEnv(): boolean {
  return typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent || '');
}

/**
 * Promise singleton dùng chung ở cấp module để đảm bảo Goong Map JS SDK chỉ được chèn `<script>`/`<link>` 1 lần duy nhất
 * ngay cả khi nhiều instance `FarmGoongMap` cùng mount song song.
 */
let goongScriptPromise: Promise<boolean> | null = null;

/**
 * Nạp động CSS và JavaScript của Goong Map JS SDK (`@goongmaps/goong-js@1.0.9`) từ CDN vào `document.head`.
 *
 * @returns Promise trả về `true` nếu `window.goongjs` sẵn sàng, `false` nếu ở môi trường test hoặc tải lỗi.
 */
function loadGoongJsSdk(): Promise<boolean> {
  if (isTestEnv()) return Promise.resolve(false);
  if (window.goongjs) return Promise.resolve(true);
  if (goongScriptPromise) return goongScriptPromise;

  goongScriptPromise = new Promise((resolve) => {
    // Chỉ chèn stylesheet Goong JS một lần duy nhất dựa theo id cố định
    if (!document.getElementById('goong-js-css')) {
      const link = document.createElement('link');
      link.id = 'goong-js-css';
      link.rel = 'stylesheet';
      link.href = 'https://cdn.jsdelivr.net/npm/@goongmaps/goong-js@1.0.9/dist/goong-js.css';
      document.head.appendChild(link);
    }
    // Chèn thẻ <script> bất đồng bộ tải Goong JS SDK
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/@goongmaps/goong-js@1.0.9/dist/goong-js.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.goongjs));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
  return goongScriptPromise;
}

/**
 * Promise singleton cấp module cho Leaflet SDK (engine bản đồ dự phòng khi không dùng được Goong MapTiles).
 */
let leafletScriptPromise: Promise<boolean> | null = null;

/**
 * Nạp động CSS và JavaScript của thư viện Leaflet (`1.9.4`) từ unpkg CDN vào `document.head`.
 *
 * @returns Promise trả về `true` nếu `window.L` sẵn sàng, `false` nếu thất bại hoặc đang ở môi trường test.
 */
function loadLeafletSdk(): Promise<boolean> {
  if (isTestEnv()) return Promise.resolve(false);
  if (window.L) return Promise.resolve(true);
  if (leafletScriptPromise) return leafletScriptPromise;

  leafletScriptPromise = new Promise((resolve) => {
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.L));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
  return leafletScriptPromise;
}

/**
 * Component hiển thị và tương tác bản đồ Goong Map (kèm fallback Leaflet) cho trang trại.
 * Hỗ trợ ghim tọa độ tâm, kéo thả marker kèm Reverse Geocode, vẽ & chỉnh sửa đa giác ranh giới,
 * tính diện tích tự động và chuyển đổi giữa ảnh vệ tinh với bản đồ đường phố.
 */
export function FarmGoongMap({
  farmName,
  address,
  province,
  district,
  ward,
  latitude,
  longitude,
  boundary = [],
  editable = false,
  height = 380,
  onLocationChange,
  onBoundaryChange,
}: FarmGoongMapProps) {
  const { lang } = useLanguage();

  // --- Nhóm Ref quản lý DOM & đối tượng bản đồ ngoài vòng đời render của React ---
  /** Phần tử DOM `<div>` làm container gắn bản đồ Goong JS hoặc Leaflet. */
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  /** Instance bản đồ hiện tại (`goongjs.Map` hoặc `L.Map`) để điều khiển camera, overlay và gọi `remove()` khi dọn dẹp. */
  const mapInstanceRef = useRef<any>(null);
  /** Ghi nhớ engine bản đồ đang hoạt động (`'goong'` hay `'leaflet'`) để gọi đúng API tương ứng. */
  const engineTypeRef = useRef<'goong' | 'leaflet' | null>(null);
  /** Marker ghim vị trí tâm trang trại hiện tại trên bản đồ. */
  const markerRef = useRef<any>(null);
  /** Danh sách marker tròn tại từng đỉnh của đa giác ranh giới (để xóa/vẽ lại sạch sẽ khi cập nhật). */
  const vertexMarkersRef = useRef<any[]>([]);
  /** Đối tượng đa giác `L.Polygon` riêng cho nhánh Leaflet (với Goong thì vẽ bằng GeoJSON Source + Layer). */
  const leafletPolygonRef = useRef<any>(null);

  // --- Nhóm State giao diện nội bộ ---
  /** Chế độ tương tác khi `editable = true`: `'pin'` (đặt tâm trang trại) hoặc `'polygon'` (chấm đỉnh vẽ ranh giới). */
  const [drawMode, setDrawMode] = useState<'pin' | 'polygon'>('pin');
  /** Lớp nền bản đồ: `'satellite'` (ảnh vệ tinh - mặc định phù hợp nhìn đất nông nghiệp) hoặc `'street'` (đường phố). */
  const [mapStyle, setMapStyle] = useState<'street' | 'satellite'>('satellite');
  /** Tọa độ tâm tự động phân giải từ địa chỉ/Tỉnh khi chưa có `latitude`/`longitude` cụ thể từ props. */
  const [resolvedCenter, setResolvedCenter] = useState<LatLngPoint>(() => {
    if (latitude != null && longitude != null) return { lat: latitude, lng: longitude };
    const prov = findProvinceOption(province);
    return prov ? { lat: prov.lat, lng: prov.lng } : DEFAULT_CENTER;
  });
  /** Trạng thái đang gọi Reverse Geocode API sau khi người dùng click/kéo marker đặt tâm. */
  const [reverseLoading, setReverseLoading] = useState(false);

  // --- Nhóm Mirror Ref chống Stale Closure ---
  // Các listener native (`map.on('click')`, `marker.on('dragend')`) chỉ đăng ký 1 lần lúc khởi tạo map,
  // nên cần đọc qua ref để luôn lấy được giá trị `drawMode`, `boundary`, `editable` và callback mới nhất.
  const drawModeRef = useRef(drawMode);
  drawModeRef.current = drawMode;
  const boundaryRef = useRef(boundary);
  boundaryRef.current = boundary;
  const editableRef = useRef(editable);
  editableRef.current = editable;
  const onLocationChangeRef = useRef(onLocationChange);
  onLocationChangeRef.current = onLocationChange;
  const onBoundaryChangeRef = useRef(onBoundaryChange);
  onBoundaryChangeRef.current = onBoundaryChange;

  // Tọa độ tâm đang hiển thị: ưu tiên tuyệt đối props `latitude/longitude`, nếu chưa có thì dùng `resolvedCenter`
  const activePoint: LatLngPoint =
    latitude != null && longitude != null
      ? { lat: latitude, lng: longitude }
      : resolvedCenter;

  // Effect 1: Tự động định vị bản đồ theo địa chỉ hành chính khi chưa có tọa độ cụ thể (debounce 250ms)
  useEffect(() => {
    // Nếu đã có tọa độ chuẩn từ props -> đồng bộ ngay và không cần gọi Geocode
    if (latitude != null && longitude != null) {
      setResolvedCenter({ lat: latitude, lng: longitude });
      return;
    }
    // Nếu mới chỉ chọn Tỉnh/Thành phố (chưa chọn Quận/Phường/Địa chỉ) -> nhảy thẳng tới tâm tỉnh từ dữ liệu tĩnh
    const prov = findProvinceOption(province);
    if (prov && !district && !ward && !address) {
      setResolvedCenter({ lat: prov.lat, lng: prov.lng });
      return;
    }
    if (!province && !district && !ward && !address) return;

    // Dùng cờ `cancelled` + `setTimeout(250ms)` để debounce và hủy cập nhật state từ request cũ (chống race condition)
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void geocodeAddress(address || '', { province, district, ward }).then((res) => {
        if (!cancelled && res) {
          setResolvedCenter({ lat: res.lat, lng: res.lng });
        } else if (!cancelled && prov) {
          setResolvedCenter({ lat: prov.lat, lng: prov.lng });
        }
      });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [latitude, longitude, province, district, ward, address]);

  /**
   * Xử lý sự kiện khi người dùng click lên bản đồ hoặc kết thúc kéo thả (`dragend`) marker tâm.
   * - Ở chế độ chỉ xem (`editable = false`): bỏ qua hoàn toàn.
   * - Ở chế độ vẽ vùng (`drawMode === 'polygon'`): nối thêm đỉnh mới vào `boundary` và gọi `onBoundaryChange`.
   * - Ở chế độ đặt tâm (`drawMode === 'pin'`): báo ngay tọa độ mới lên form cha, sau đó gọi `reverseGeocodeGoong`
   *   để tự động điền địa chỉ văn bản + Tỉnh/Quận/Phường tương ứng.
   *
   * @param lat - Vĩ độ điểm vừa chọn/thả.
   * @param lng - Kinh độ điểm vừa chọn/thả.
   */
  const handleMapClick = async (lat: number, lng: number) => {
    if (!editableRef.current) return;
    // Làm tròn 6 chữ số thập phân (~0.11m) cho gọn và đồng nhất với DB
    const roundedLat = Number(lat.toFixed(6));
    const roundedLng = Number(lng.toFixed(6));

    if (drawModeRef.current === 'polygon') {
      // Thêm đỉnh mới vào cuối danh sách đỉnh đa giác ranh giới
      const nextPoints = [...boundaryRef.current, { lat: roundedLat, lng: roundedLng }];
      onBoundaryChangeRef.current?.(nextPoints);
      // Nếu trang trại chưa có tọa độ tâm thì lấy luôn đỉnh đầu tiên làm tâm
      if (latitude == null || longitude == null) {
        onLocationChangeRef.current?.(roundedLat, roundedLng, null);
      }
    } else {
      // Chế độ đặt tâm: cập nhật tọa độ ngay (optimistic) rồi chạy Reverse Geocode bất đồng bộ
      setReverseLoading(true);
      onLocationChangeRef.current?.(roundedLat, roundedLng, null);
      try {
        const rev = await reverseGeocodeGoong(roundedLat, roundedLng);
        if (rev) {
          onLocationChangeRef.current?.(roundedLat, roundedLng, rev);
        }
      } finally {
        setReverseLoading(false);
      }
    }
  };

  // Effect 2: Khởi tạo engine bản đồ (Goong JS ưu tiên, fallback sang Leaflet) và dọn dẹp khi unmount hoặc đổi `mapStyle`
  useEffect(() => {
    if (isTestEnv() || !mapContainerRef.current) return;

    // Cờ kiểm soát trường hợp component bị unmount trong lúc đang chờ tải script CDN bất đồng bộ
    let disposed = false;
    const container = mapContainerRef.current;
    const maptilesKey = getGoongMaptilesKey();

    const initMap = async () => {
      // Hủy instance bản đồ cũ (nếu có) trước khi dựng lại bản đồ mới theo `mapStyle`
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {
          // Bỏ qua lỗi nếu instance đã bị dọn trước đó
        }
        mapInstanceRef.current = null;
        engineTypeRef.current = null;
      }
      container.innerHTML = '';

      // --- Nhánh 1 (Ưu tiên): Khởi tạo Goong Map JS SDK khi có MapTiles Key ---
      if (maptilesKey) {
        const goongReady = await loadGoongJsSdk();
        if (disposed) return;
        if (goongReady && window.goongjs) {
          try {
            window.goongjs.accessToken = maptilesKey;
            const styleUrl =
              mapStyle === 'satellite'
                ? 'https://tiles.goong.io/assets/goong_satellite.json'
                : 'https://tiles.goong.io/assets/goong_map_web.json';
            // Lưu ý: Goong JS / MapLibre dùng thứ tự tọa độ [lng, lat] theo chuẩn GeoJSON
            const map = new window.goongjs.Map({
              container,
              style: styleUrl,
              center: [activePoint.lng, activePoint.lat],
              zoom: boundaryRef.current.length > 0 ? 16 : 14,
            });
            // Thêm cụm nút phóng to / thu nhỏ / la bàn ở góc trên bên phải
            map.addControl(new window.goongjs.NavigationControl(), 'top-right');

            map.on('click', (e: any) => {
              if (e?.lngLat) {
                void handleMapClick(e.lngLat.lat, e.lngLat.lng);
              }
            });

            // Chỉ vẽ GeoJSON source/layer đa giác sau khi style bản đồ đã tải xong hoàn toàn (`load`)
            map.on('load', () => {
              if (disposed) return;
              syncMapOverlays(map, 'goong');
            });

            mapInstanceRef.current = map;
            engineTypeRef.current = 'goong';
            return;
          } catch {
            // Nếu MapTiles Key hết hạn/không hợp lệ hoặc WebGL lỗi -> tự động rơi xuống nhánh Leaflet dự phòng
          }
        }
      }

      // --- Nhánh 2 (Dự phòng): Khởi tạo bản đồ Leaflet khi chưa cấu hình MapTiles Key hoặc Goong lỗi ---
      const leafletReady = await loadLeafletSdk();
      if (disposed || !leafletReady || !window.L) return;

      const L = window.L;
      // Lưu ý: Leaflet dùng thứ tự tọa độ [lat, lng] (ngược với Goong JS)
      const map = L.map(container, {
        center: [activePoint.lat, activePoint.lng],
        zoom: boundaryRef.current.length > 0 ? 16 : 14,
      });

      if (mapStyle === 'satellite') {
        // Lớp nền ảnh vệ tinh Esri World Imagery
        L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          {
            attribution: 'Esri Satellite',
            maxZoom: 19,
          }
        ).addTo(map);
        // Lớp nhãn địa danh & ranh giới phủ lên trên ảnh vệ tinh giúp dễ nhận diện khu vực
        L.tileLayer(
          'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 19 }
        ).addTo(map);
      } else {
        // Lớp nền bản đồ đường phố OpenStreetMap
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: 'OpenStreetMap',
          maxZoom: 19,
        }).addTo(map);
      }

      map.on('click', (e: any) => {
        if (e?.latlng) {
          void handleMapClick(e.latlng.lat, e.latlng.lng);
        }
      });

      mapInstanceRef.current = map;
      engineTypeRef.current = 'leaflet';
      syncMapOverlays(map, 'leaflet');
    };

    void initMap();

    // Cleanup lifecycle: giải phóng bản đồ & WebGL context khi unmount hoặc trước khi re-init theo `mapStyle`
    return () => {
      disposed = true;
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch {
          // Bỏ qua lỗi khi dọn dẹp
        }
        mapInstanceRef.current = null;
        engineTypeRef.current = null;
      }
    };
  }, [mapStyle]);

  /**
   * Đồng bộ toàn bộ lớp phủ (overlay) lên bản đồ hiện tại (dùng chung cho cả 2 engine Goong JS và Leaflet):
   * 1. Marker tâm trang trại kèm Popup thông tin (cho phép kéo thả khi `editable = true`).
   * 2. Các marker tròn tại từng đỉnh đa giác (cho phép kéo thả chỉnh hình dáng vùng khi `editable = true`).
   * 3. Đa giác ranh giới trang trại (GeoJSON Fill + Line layer trên Goong JS, hoặc `L.polygon` trên Leaflet).
   *
   * @param map - Instance bản đồ đang hoạt động.
   * @param engine - Engine hiện tại (`'goong'` hoặc `'leaflet'`).
   */
  const syncMapOverlays = (map: any, engine: 'goong' | 'leaflet') => {
    if (!map) return;

    // Xác định đa giác hiển thị: nếu ở chế độ chỉ xem (!editable) mà chưa vẽ ranh giới (< 3 đỉnh)
    // nhưng đã có tọa độ tâm thì tự động sinh 1 đa giác mẫu nhỏ quanh tâm để trực quan hóa vị trí
    const displayPolygon =
      boundary.length >= 3
        ? boundary
        : !editable && latitude != null && longitude != null
          ? generateSampleFarmPolygon({ lat: latitude, lng: longitude }, 0.00045)
          : boundary;

    // Nội dung HTML cho Popup hiển thị khi người dùng nhấn vào marker tâm trang trại
    const popupHtml = `
      <div style="font-family: Inter, sans-serif; min-width: 180px; padding: 2px;">
        <strong style="color: #065f46; font-size: 13.5px; display: block; margin-bottom: 3px;">
          ${farmName || (lang === 'en' ? "Farm location" : 'Vị trí trang trại')}
        </strong>
        <span style="color: #475569; font-size: 12px; display: block;">
          ${[address, ward, district, province].filter(Boolean).join(', ') || (lang === 'en' ? "Coordinates pinned on map" : 'Đã ghim tọa độ trên bản đồ')}
        </span>
        <span style="color: #059669; font-size: 11.5px; font-weight: 600; display: block; margin-top: 4px;">
          📍 ${activePoint.lat.toFixed(5)}, ${activePoint.lng.toFixed(5)}
        </span>
      </div>
    `;

    if (engine === 'goong' && window.goongjs) {
      // --- 1. Marker tâm trang trại (Goong JS) ---
      if (markerRef.current) {
        markerRef.current.remove();
      }
      const popup = new window.goongjs.Popup({ offset: 25 }).setHTML(popupHtml);
      const marker = new window.goongjs.Marker({
        color: '#10b981',
        draggable: editable,
      })
        .setLngLat([activePoint.lng, activePoint.lat])
        .setPopup(popup)
        .addTo(map);

      // Khi ở chế độ chỉnh sửa, kéo thả marker tâm sẽ kích hoạt lại handleMapClick (cập nhật tọa độ + Reverse Geocode)
      if (editable) {
        marker.on('dragend', () => {
          const lngLat = marker.getLngLat();
          if (lngLat) {
            void handleMapClick(lngLat.lat, lngLat.lng);
          }
        });
      }
      markerRef.current = marker;

      // --- 2. Các điểm đỉnh của đa giác ranh giới (Goong JS) ---
      vertexMarkersRef.current.forEach((m) => m.remove());
      vertexMarkersRef.current = [];
      displayPolygon.forEach((pt, idx) => {
        // Tạo DOM element chấm tròn xanh lá đại diện cho từng mốc ranh giới
        const el = document.createElement('div');
        el.style.width = '14px';
        el.style.height = '14px';
        el.style.borderRadius = '50%';
        el.style.background = '#10b981';
        el.style.border = '2px solid #ffffff';
        el.style.boxShadow = '0 2px 6px rgba(0,0,0,0.35)';
        el.style.cursor = editable ? 'grab' : 'pointer';
        el.title = (lang === 'en' ? `Boundary point #${idx + 1}: ${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)}` : `Điểm mốc #${idx + 1}: ${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)}`);

        const vm = new window.goongjs.Marker({ element: el, draggable: editable })
          .setLngLat([pt.lng, pt.lat])
          .addTo(map);

        // Kéo thả từng đỉnh sẽ cập nhật tọa độ đúng chỉ số `idx` và báo về component cha qua `onBoundaryChange`
        if (editable) {
          vm.on('dragend', () => {
            const pos = vm.getLngLat();
            if (pos) {
              const updated = displayPolygon.map((item, i) =>
                i === idx ? { lat: Number(pos.lat.toFixed(6)), lng: Number(pos.lng.toFixed(6)) } : item
              );
              onBoundaryChangeRef.current?.(updated);
            }
          });
        }
        vertexMarkersRef.current.push(vm);
      });

      // --- 3. Vẽ đa giác trang trại bằng GeoJSON Source & 2 Layer (fill + line) ---
      const sourceId = 'farm-boundary-source';
      const fillLayerId = 'farm-boundary-fill';
      const lineLayerId = 'farm-boundary-line';

      // Chuẩn GeoJSON Polygon yêu cầu vòng khép kín (đỉnh cuối trùng đỉnh đầu) và thứ tự [lng, lat]
      const coordinates =
        displayPolygon.length >= 3
          ? [[...displayPolygon.map((p) => [p.lng, p.lat]), [displayPolygon[0].lng, displayPolygon[0].lat]]]
          : [];

      const geojsonData = {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates,
        },
      };

      // Chỉ thao tác Source/Layer khi style của Goong Map đã load xong để tránh lỗi runtime
      if (map.isStyleLoaded()) {
        const existingSource = map.getSource(sourceId);
        if (existingSource) {
          // Đã có source -> chỉ cập nhật dữ liệu mới (hiệu năng cao, không nhấp nháy)
          existingSource.setData(geojsonData);
        } else {
          map.addSource(sourceId, { type: 'geojson', data: geojsonData });
          // Lớp tô màu nền vùng trang trại (xanh ngọc bán trong suốt 32%)
          map.addLayer({
            id: fillLayerId,
            type: 'fill',
            source: sourceId,
            paint: {
              'fill-color': '#10b981',
              'fill-opacity': 0.32,
            },
          });
          // Lớp đường viền đậm bao quanh ranh giới trang trại
          map.addLayer({
            id: lineLayerId,
            type: 'line',
            source: sourceId,
            paint: {
              'line-color': '#047857',
              'line-width': 3,
            },
          });
        }
      }
    } else if (engine === 'leaflet' && window.L) {
      // --- Nhánh dự phòng Leaflet: vẽ lại marker tâm, đa giác và các đỉnh kéo thả ---
      const L = window.L;
      if (markerRef.current) {
        markerRef.current.remove();
      }
      // Tạo biểu tượng ghim hình giọt nước tùy chỉnh bằng HTML/CSS (không phụ thuộc file ảnh icon mặc định của Leaflet)
      const farmIcon = L.divIcon({
        className: 'custom-farm-pin',
        html: `<div style="width:32px;height:32px;border-radius:50% 50% 50% 0;background:linear-gradient(135deg,#10b981,#047857);transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(4,120,87,0.45);border:2px solid #fff;"></div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -28],
      });

      const marker = L.marker([activePoint.lat, activePoint.lng], {
        icon: farmIcon,
        draggable: editable,
      })
        .addTo(map)
        .bindPopup(popupHtml);

      if (editable) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          if (pos) {
            void handleMapClick(pos.lat, pos.lng);
          }
        });
      }
      markerRef.current = marker;

      // Dọn sạch đa giác & marker đỉnh cũ trước khi vẽ lại
      if (leafletPolygonRef.current) {
        leafletPolygonRef.current.remove();
        leafletPolygonRef.current = null;
      }
      vertexMarkersRef.current.forEach((m) => m.remove());
      vertexMarkersRef.current = [];

      // Vẽ đa giác (hoặc đoạn thẳng nét đứt khi người dùng mới chấm 2 điểm đầu tiên)
      if (displayPolygon.length >= 2) {
        const latlngs = displayPolygon.map((p) => [p.lat, p.lng]);
        leafletPolygonRef.current = L.polygon(latlngs, {
          color: '#047857',
          weight: 3,
          fillColor: '#10b981',
          fillOpacity: 0.32,
          dashArray: displayPolygon.length === 2 ? '6, 6' : undefined,
        }).addTo(map);
      }

      // Vẽ từng marker đỉnh đa giác trên Leaflet và gắn sự kiện kéo thả khi `editable = true`
      displayPolygon.forEach((pt, idx) => {
        const vertexIcon = L.divIcon({
          className: 'custom-farm-vertex',
          html: `<div style="width:14px;height:14px;border-radius:50%;background:#10b981;border:2px solid #fff;box-shadow:0 2px 5px rgba(0,0,0,0.35);" title="${(lang === 'en' ? "Boundary point #" : 'Điểm mốc #')}${idx + 1}"></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });
        const vm = L.marker([pt.lat, pt.lng], {
          icon: vertexIcon,
          draggable: editable,
        }).addTo(map);

        if (editable) {
          vm.on('dragend', () => {
            const pos = vm.getLatLng();
            if (pos) {
              const updated = displayPolygon.map((item, i) =>
                i === idx ? { lat: Number(pos.lat.toFixed(6)), lng: Number(pos.lng.toFixed(6)) } : item
              );
              onBoundaryChangeRef.current?.(updated);
            }
          });
        }
        vertexMarkersRef.current.push(vm);
      });
    }
  };

  // Effect 3: Đồng bộ lại Marker, Đa giác và trượt camera bản đồ mượt mà mỗi khi tọa độ/boundary/địa chỉ thay đổi
  useEffect(() => {
    const map = mapInstanceRef.current;
    const engine = engineTypeRef.current;
    if (!map || !engine) return;

    syncMapOverlays(map, engine);

    if (engine === 'goong') {
      try {
        // Goong JS: hiệu ứng bay mượt tới tọa độ mới, giữ mức zoom tối thiểu là 14
        map.flyTo({ center: [activePoint.lng, activePoint.lat], zoom: Math.max(map.getZoom(), 14), duration: 700 });
      } catch {
        // Bỏ qua nếu bản đồ đang trong quá trình hủy
      }
    } else if (engine === 'leaflet') {
      try {
        // Leaflet: di chuyển góc nhìn có animation tới [lat, lng]
        map.setView([activePoint.lat, activePoint.lng], Math.max(map.getZoom(), 14), { animate: true });
      } catch {
        // Bỏ qua lỗi chuyển góc nhìn
      }
    }
  }, [activePoint.lat, activePoint.lng, boundary, farmName, address, province, district, ward]);

  // Effect 4: Cập nhật lại nội dung Popup và tooltip các đỉnh khi người dùng chuyển đổi ngôn ngữ (`vi` <-> `en`)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const engine = engineTypeRef.current;
    if (map && engine) syncMapOverlays(map, engine);
  }, [lang]);

  // Đa giác hiệu lực dùng để tính diện tích hiển thị trên thanh công cụ và thanh chân bản đồ
  const effectivePolygon =
    boundary.length >= 3
      ? boundary
      : !editable && latitude != null && longitude != null
        ? generateSampleFarmPolygon({ lat: latitude, lng: longitude }, 0.00045)
        : boundary;

  // Tính diện tích thực tế (m²) và quy đổi sang hecta (1 ha = 10,000 m²) định dạng theo ngôn ngữ hiện tại
  const areaM2 = calculatePolygonAreaM2(effectivePolygon);
  const areaHa = uiFormatNumber(areaM2 / 10000, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  /**
   * Tạo nhanh khung đa giác 4 đỉnh mẫu quanh `activePoint` để người dùng dễ kéo chỉnh ranh giới.
   * Nếu trang trại chưa ghim tọa độ tâm thì đồng thời lưu luôn `activePoint` làm tọa độ tâm.
   */
  const handleGenerateSamplePolygon = () => {
    const sample = generateSampleFarmPolygon(activePoint);
    onBoundaryChange?.(sample);
    if (latitude == null || longitude == null) {
      onLocationChange?.(activePoint.lat, activePoint.lng, null);
    }
  };

  /**
   * Hoàn tác (xóa) đỉnh đa giác cuối cùng vừa chấm trên bản đồ.
   */
  const handleUndoVertex = () => {
    if (boundary.length === 0) return;
    onBoundaryChange?.(boundary.slice(0, -1));
  };

  /**
   * Xóa toàn bộ các đỉnh đa giác ranh giới đã vẽ.
   */
  const handleClearPolygon = () => {
    onBoundaryChange?.([]);
  };

  return (
    <div className="farm-goong-map-card" style={{ border: '1px solid var(--color-input-border)', borderRadius: '14px', overflow: 'hidden', background: 'var(--color-surface)', marginTop: '8px' }}>
      {/* Thanh công cụ phía trên bản đồ: tiêu đề, badge diện tích/trạng thái Reverse Geocode và các nút thao tác */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '12px 16px', background: 'var(--color-page)', borderBottom: '1px solid var(--color-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '13.5px', color: 'var(--color-text)' }}>
            {(lang === 'en' ? "🗺️ Farm coordinates & Boundary map" : "🗺️ Bản đồ tọa độ & Ranh giới trang trại")}
          </span>
          {/* Hiển thị diện tích vùng đa giác đã vẽ (m² và ha) khi có ít nhất 3 đỉnh hợp lệ */}
          {areaM2 > 0 && (
            <span style={{ background: 'var(--color-success-bg)', color: 'var(--color-success)', fontWeight: 700, fontSize: '12px', padding: '3px 10px', borderRadius: '999px' }}>
              {(lang === 'en' ? "📐 Drawn area: " : "📐 Diện tích vùng vẽ: ")} {uiFormatNumber(areaM2, lang)} m² (~{areaHa} ha)
            </span>
          )}
          {/* Trạng thái đang gọi Goong Reverse Geocode API sau khi click/kéo marker tâm */}
          {reverseLoading && (
            <span style={{ fontSize: '12px', color: 'var(--color-primary-text)', fontWeight: 600 }}>
              {(lang === 'en' ? "⏳ Syncing address..." : "⏳ Đang đồng bộ địa chỉ...")}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {/* Cụm nút công cụ chỉnh sửa: chỉ hiển thị khi `editable = true` (ẩn ở chế độ chỉ xem) */}
          {editable && (
            <>
              {/* Chế độ đặt tâm trang trại (click bản đồ / kéo marker để cập nhật lat, lng + Reverse Geocode) */}
              <button
                type="button"
                onClick={() => setDrawMode('pin')}
                style={{
                  padding: '6px 11px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: drawMode === 'pin' ? '1px solid var(--color-primary-text)' : '1px solid var(--color-input-border)',
                  background: drawMode === 'pin' ? 'var(--color-success-bg)' : 'var(--color-surface)',
                  color: drawMode === 'pin' ? 'var(--color-primary-text)' : 'var(--color-body)',
                  cursor: 'pointer',
                }}
              >
                {(lang === 'en' ? "📍 Set farm center" : "📍 Đặt tâm trang trại")}
              </button>
              {/* Chế độ vẽ đa giác ranh giới (mỗi lần click bản đồ thêm 1 đỉnh mới) */}
              <button
                type="button"
                onClick={() => setDrawMode('polygon')}
                style={{
                  padding: '6px 11px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: drawMode === 'polygon' ? '1px solid var(--color-primary-text)' : '1px solid var(--color-input-border)',
                  background: drawMode === 'polygon' ? 'var(--color-success-bg)' : 'var(--color-surface)',
                  color: drawMode === 'polygon' ? 'var(--color-primary-text)' : 'var(--color-body)',
                  cursor: 'pointer',
                }}
              >
                {(lang === 'en' ? "✏️ Draw farm boundary (" : "✏️ Vẽ vùng trang trại (")}{boundary.length} {(lang === 'en' ? " points)" : " điểm)")}
              </button>
              {/* Nút tạo nhanh đa giác 4 đỉnh mẫu quanh tâm hiện tại */}
              <button
                type="button"
                onClick={handleGenerateSamplePolygon}
                title={(lang === 'en' ? "Create a farm boundary around the current location" : "Tạo nhanh khung ranh giới trang trại quanh vị trí hiện tại")}
                style={{
                  padding: '6px 11px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: '1px solid var(--color-primary)',
                  background: 'var(--color-primary)',
                  color: 'var(--color-on-primary)',
                  cursor: 'pointer',
                }}
              >
                {(lang === 'en' ? "📐 Create sample farm boundary" : "📐 Tạo khung trang trại mẫu")}
              </button>
              {/* Nút Hoàn tác đỉnh cuối & Xóa toàn bộ vùng: chỉ hiện khi đã có ít nhất 1 điểm */}
              {boundary.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleUndoVertex}
                    style={{
                      padding: '6px 10px',
                      fontSize: '12px',
                      borderRadius: '8px',
                      border: '1px solid var(--color-input-border)',
                      background: 'var(--color-surface)',
                      color: 'var(--color-body)',
                      cursor: 'pointer',
                    }}
                  >
                    {(lang === 'en' ? "↩️ Undo" : "↩️ Hoàn tác")}
                  </button>
                  <button
                    type="button"
                    onClick={handleClearPolygon}
                    style={{
                      padding: '6px 10px',
                      fontSize: '12px',
                      borderRadius: '8px',
                      border: '1px solid var(--color-border)',
                      background: 'var(--color-danger-bg)',
                      color: 'var(--color-danger)',
                      cursor: 'pointer',
                    }}
                  >
                    {(lang === 'en' ? "🗑️ Clear boundary" : "🗑️ Xóa vùng")}
                  </button>
                </>
              )}
            </>
          )}

          {/* Nút chuyển đổi lớp nền bản đồ: Ảnh vệ tinh <-> Bản đồ đường phố (luôn khả dụng ở cả 2 chế độ) */}
          <button
            type="button"
            onClick={() => setMapStyle((s) => (s === 'satellite' ? 'street' : 'satellite'))}
            style={{
              padding: '6px 10px',
              fontSize: '12px',
              fontWeight: 600,
              borderRadius: '8px',
              border: '1px solid var(--color-input-border)',
              background: 'var(--color-surface)',
              color: 'var(--color-body)',
              cursor: 'pointer',
            }}
          >
            {(lang === 'en' ? mapStyle === 'satellite' ? "🗺️ Street map" : "🛰️ Satellite imagery" : mapStyle === 'satellite' ? '🗺️ Bản đồ đường phố' : '🛰️ Ảnh vệ tinh')}
          </button>
        </div>
      </div>

      {/* Thanh gợi ý thao tác nhanh theo `drawMode`, chỉ hiển thị khi ở chế độ đăng ký/chỉnh sửa */}
      {editable && (
        <div style={{ padding: '8px 16px', background: 'var(--color-success-bg)', borderBottom: '1px solid var(--color-border)', fontSize: '12.5px', color: 'var(--color-primary-text)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <span>
            {(lang === 'en' ? drawMode === 'pin' ? "💡 Tip: Select a Province/City, District, and Ward/Commune, or click the map to pin the farm center." : "💡 Tip: Click points on the map to draw the farm boundary polygon (at least 3 points), or click \"Create sample farm boundary\" and drag its vertices." : drawMode === 'pin'
              ? '💡 Mẹo: Chọn Tỉnh/Thành phố, Quận/Huyện, Phường/Xã hoặc nhấp trực tiếp lên bản đồ để ghim tọa độ tâm trang trại.'
              : '💡 Mẹo: Nhấp lần lượt các điểm trên bản đồ để vẽ đa giác ranh giới trang trại (ít nhất 3 điểm), hoặc bấm "Tạo khung trang trại mẫu" rồi kéo các đỉnh.')}
          </span>
        </div>
      )}

      {/* Khung DOM container để gắn bản đồ Goong JS (WebGL) hoặc Leaflet */}
      <div
        ref={mapContainerRef}
        style={{
          width: '100%',
          height: `${height}px`,
          position: 'relative',
          background: 'var(--color-border)',
        }}
      />

      {/* Thanh thông tin chân bản đồ: hiển thị tọa độ tâm (lat, lng), số đỉnh đa giác & tóm tắt địa giới hành chính */}
      <div style={{ padding: '10px 16px', background: 'var(--color-page)', borderTop: '1px solid var(--color-border)', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', fontSize: '12.5px', color: 'var(--color-body)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          <span>
            <strong>{(lang === 'en' ? "📍 Center coordinates:" : "📍 Tọa độ tâm:")}</strong>{' '}
            {(lang === 'en' ? latitude != null && longitude != null ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}` : `${activePoint.lat.toFixed(6)}, ${activePoint.lng.toFixed(6)} (Automatic for selected area)` : latitude != null && longitude != null
              ? `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
              : `${activePoint.lat.toFixed(6)}, ${activePoint.lng.toFixed(6)} (Tự động theo khu vực)`)}
          </span>
          <span>
            <strong>{(lang === 'en' ? "🗺️ Boundary drawn on map:" : "🗺️ Ranh giới vẽ trên map:")}</strong>{' '}
            {(lang === 'en' ? effectivePolygon.length >= 3 ? `Drawn ${effectivePolygon.length} vertices (${uiFormatNumber(areaM2, lang)} m²)` : "No boundary polygon drawn" : effectivePolygon.length >= 3
              ? `Đã vẽ ${effectivePolygon.length} đỉnh (${uiFormatNumber(areaM2, lang)} m²)`
              : 'Chưa vẽ đa giác ranh giới')}
          </span>
        </div>
        {province && (
          <span style={{ color: 'var(--color-primary-text)', fontWeight: 600 }}>
            {[ward, district, province].filter(Boolean).join(' • ')}
          </span>
        )}
      </div>
    </div>
  );
}
