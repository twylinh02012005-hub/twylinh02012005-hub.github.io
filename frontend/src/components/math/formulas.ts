import { BLIND_LIMIT } from '../../services/visibility';
import { HEEL_FAIL, HEEL_WARN, MIN_ROLL_PERIOD, STRENGTH_WARN, TRIM_BY_BOW_WARN } from '../../services/safetyAssessment';
import { FEEDER_BEAM, FEEDER_DEPTH, FEEDER_DESIGN_DRAFT, FEEDER_LPP, PROPELLER_TOP } from '../../services/shipConstants';
import { LIGHTSHIP } from '../../services/loadingStability';
import { WEATHER } from '../../services/weatherCriterion';
import { CONT_40, HOLD_TANK_TOP_Y, ROW_PITCH, STACK_LIMITS, TIER_PITCH } from '../../services/stowage';
import { DEFAULT_TARGET_LCG } from '../../services/autoStow';
import { formatNumber } from '../../utils/math';
import { tn } from './tex';

const t = String.raw;

export interface Formula {
  name: string;
  tex: string[];
  /** Thông số trong công thức tra được ở bảng nào. */
  table?: string;
  /** Thông số lấy từ hồ sơ tàu, kèm giá trị. */
  ship?: string;
  note?: string;
}
export interface FormulaGroup {
  title: string;
  items: Formula[];
}

const HYDRO = 'Bảng thủy tĩnh';
const PARTICULARS = 'Thông số tàu';
const L = `$L$ = ${FEEDER_LPP} m`;
const B = `$B$ = ${FEEDER_BEAM} m`;
const D = `$D$ = ${FEEDER_DEPTH} m`;

/** Mọi công thức chương trình dùng để tính, xếp theo thứ tự tính. Hằng số lấy từ chính mã tính nên không lệch nhau. */
export const FORMULAS: FormulaGroup[] = [
  {
    title: 'Lát cắt vỏ tàu',
    items: [
      {
        name: 'Diện tích và tâm của một lát cắt',
        tex: [
          t`c_i = u_i v_{i+1} - u_{i+1} v_i,\qquad A = \tfrac{1}{2}\left|\sum c_i\right|`,
          t`\bar u = \dfrac{\sum (u_i + u_{i+1})\,c_i}{3\sum c_i},\qquad \bar v = \dfrac{\sum (v_i + v_{i+1})\,c_i}{3\sum c_i}`,
        ],
        note: 'Mỗi lát cắt là bao lồi của các điểm vỏ chiếu xuống mặt phẳng ngang; $u$ theo chiều dọc tàu, $v$ theo chiều ngang.',
      },
      {
        name: 'Mômen quán tính của lát cắt',
        tex: [
          t`I_T = \tfrac{1}{12}\left|\sum (v_i^2 + v_i v_{i+1} + v_{i+1}^2)\,c_i\right| - A\,\bar v^{\,2}`,
          t`I_L = \tfrac{1}{12}\left|\sum (u_i^2 + u_i u_{i+1} + u_{i+1}^2)\,c_i\right| - A\,\bar u^{\,2}`,
        ],
      },
    ],
  },
  {
    title: 'Thủy tĩnh',
    items: [
      { name: 'Thể tích chiếm nước', table: `$\\nabla$ theo mớn $T$ – ${HYDRO}`, tex: [t`\nabla(T) = \int_0^T A(z)\,dz \approx \sum A_i\,h_i`], note: '$h_i$ là bề dày phần ngập nước của lát cắt thứ $i$.' },
      { name: 'Tâm nổi', table: `$KB$, $LCB$ – ${HYDRO}`, tex: [t`KB = \dfrac{\int_0^T z\,A(z)\,dz}{\nabla},\qquad LCB = \dfrac{\int_0^T \bar u(z)\,A(z)\,dz}{\nabla}`] },
      { name: 'Bán kính tâm nghiêng và chiều cao tâm nghiêng', table: `$BM_T$, $BM_L$, $KM_T$, $KM_L$, $LCF$ – ${HYDRO}`, tex: [t`BM_T = \dfrac{I_T}{\nabla},\quad BM_L = \dfrac{I_L}{\nabla},\quad KM_T = KB + BM_T,\quad KM_L = KB + BM_L`], note: 'I_T và I_L lấy tại mặt đường nước. LCF là tâm dọc $\\bar u$ của mặt đường nước.' },
      { name: 'Số tấn làm mớn đổi 1 cm', table: `$TPC$, $A_w$ – ${HYDRO}`, tex: [t`TPC = \dfrac{\rho\,A_w}{100}`] },
      { name: 'Mômen làm độ chúi đổi 1 cm', table: `$MCTC$ (cột $MTC$), $KM_L$ – ${HYDRO}`, ship: `${L} – ${PARTICULARS}`, tex: [t`MCTC = \dfrac{\Delta\,GM_L}{100\,L},\qquad GM_L = KM_L - (KG + FSC)`] },
      { name: 'Hệ số béo', table: `$C_B$, $C_{WP}$ – ${HYDRO}`, ship: `${L}, ${B} – ${PARTICULARS}`, tex: [t`C_B = \dfrac{\nabla}{L\,B\,T},\qquad C_{WP} = \dfrac{A_w}{L\,B}`] },
    ],
  },
  {
    title: 'Trọng lượng và trọng tâm',
    items: [
      { name: 'Lượng chiếm nước và trọng tải', table: `$\\Delta$ theo mớn $T$ – ${HYDRO}`, ship: `tàu không ${formatNumber(LIGHTSHIP.weight, 0)} t – ${PARTICULARS}`, tex: [t`\Delta = \sum w_i,\qquad DWT = \Delta - ${tn(LIGHTSHIP.weight, 0)}`], note: 'Tổng gồm tàu không, nhiên liệu, dầu, nước ngọt, nước dằn và hàng.' },
      { name: 'Trọng tâm tàu', ship: `tàu không có $KG$ = ${formatNumber(LIGHTSHIP.kg, 2)} m, $LCG$ = ${formatNumber(LIGHTSHIP.lcgFromAP, 2)} m từ AP – ${PARTICULARS}`, tex: [t`KG = \dfrac{\sum w_i z_i}{\Delta},\qquad LCG = \dfrac{\sum w_i x_i}{\Delta},\qquad TCG = \dfrac{\sum w_i y_i}{\Delta}`] },
      {
        name: 'Vị trí một container ở tầng thứ n, hàng thứ r (đếm từ 0)',
        tex: [
          t`z_{\text{hầm}} = ${tn(HOLD_TANK_TOP_Y)} + \tfrac{1}{2}\,${tn(CONT_40.h)} + ${tn(TIER_PITCH)}\,n`,
          t`z_{\text{boong}} = z_{\text{mặt boong}} + ${tn(1.65)} + \tfrac{1}{2}\,${tn(CONT_40.h)} + ${tn(TIER_PITCH)}\,n`,
          t`y = ${tn(ROW_PITCH)}\,(r - ${tn(4.5)}),\qquad x = x_{\text{bay}}\;\;(\text{20 ft: } x_{\text{bay}} \pm ${tn(CONT_40.l / 4)})`,
        ],
        note: 'Hàng $r$ đếm từ mạn trái sang mạn phải. Trọng tâm coi như nằm giữa thùng.',
      },
      { name: 'Số hiệu Bay và Tier', tex: [t`BB = 4\,b + 2,\qquad TT_{\text{hầm}} = 2(n+1),\qquad TT_{\text{boong}} = 82 + 2n`], note: '$b$ đếm từ mũi, bắt đầu từ 0. Container 20 ft lấy số lẻ: BB trừ 1 ở nửa mũi, cộng 1 ở nửa lái.' },
    ],
  },
  {
    title: 'Két và mặt thoáng',
    items: [
      { name: 'Thể tích theo mực đo', table: '$V$ theo mực đo $h$, $V_{max}$, $h_{max}$ (thước đầy) – Bảng dung két', tex: [t`V = V_{max}\left(\dfrac{h}{h_{max}}\right)^{k}`], note: '$k$ là hệ số hình dạng của két (bằng 1 với két hình hộp).' },
      { name: 'Chia nước dằn vào các két khi kéo thanh Nước dằn từ p đến p′', tex: [t`f' = f\,\dfrac{p'}{p}\quad (p' < p)`, t`f' = f + (1 - f)\,\dfrac{p' - p}{1 - p}\quad (p' > p)`], note: '$p$ là mức nước dằn chung, $f$ là mức đầy của từng két. Giảm thì rút đều mọi két, nên két đang đầy thành két lưng và $FSC$ tăng.' },
      { name: 'Khối lượng và trọng tâm chất lỏng', table: '$V_{max}$, $\\rho_l$ – Bảng dung két', tex: [t`w = \rho_l\,f\,V_{max},\qquad z = z_{\text{đáy}} + \tfrac{1}{2}\,f\,H`], note: '$f$ là mức đầy từ 0 đến 1, $H$ là chiều cao két.' },
      { name: 'Mômen mặt thoáng', tex: [t`i = \dfrac{l\,b^3}{12\,n^2},\qquad FSM = \rho_l\,i,\qquad FSC = \dfrac{\sum FSM}{\Delta}`], note: 'Chỉ tính két lưng, mức đầy từ 2% đến 98%. $l$, $b$ là chiều dài và chiều rộng mặt thoáng, $n$ là số ngăn theo chiều rộng.' },
    ],
  },
  {
    title: 'Mớn nước và độ chúi',
    items: [
      { name: 'Mớn tại LCF', table: `$T$ theo $\\nabla$ hoặc $\\Delta$ – ${HYDRO}`, tex: [t`\nabla(T) = \dfrac{\Delta}{\rho}\;\Rightarrow\;T`], note: 'Tìm $T$ bằng cách chia đôi trên đường cong thể tích.' },
      { name: 'Hiệu số mớn (dương là chúi lái)', table: `$LCB$, $MCTC$ (cột $MTC$) theo mớn $T$ – ${HYDRO}`, tex: [t`t = \dfrac{\Delta\,(LCB - LCG)}{100\,MCTC}`] },
      { name: 'Mớn lái, mớn mũi và mớn giữa', table: `$LCF$ – ${HYDRO}`, ship: `${L} – ${PARTICULARS}`, tex: [t`T_A = T + t\,\dfrac{LCF}{L},\qquad T_F = T - t\,\dfrac{L - LCF}{L},\qquad T_G = \dfrac{T_A + T_F}{2}`] },
      { name: 'Mạn khô và góc ngập mép boong', ship: `${D}, ${B} – ${PARTICULARS}`, tex: [t`f = D - T,\qquad \varphi_d = \arctan\dfrac{2f}{B}`], note: 'Mạn khô nhỏ nhất lấy với mớn lớn hơn trong hai mớn mũi và lái.' },
      { name: 'Khoảng nước dưới ki', tex: [t`UKC = H_{\text{bến}} - T_{\text{sâu nhất}}`], note: 'Mớn sâu nhất đo tới điểm thấp nhất của vỏ khi tàu đã chúi và nghiêng.' },
    ],
  },
  {
    title: 'Ổn định ban đầu',
    items: [
      { name: 'Chiều cao thế vững', table: `$KM_T$ theo mớn $T$ – ${HYDRO}`, tex: [t`GM = KM_T - KG - FSC`] },
      { name: 'Góc nghiêng cân bằng', tex: [t`\tan\varphi = \dfrac{TCG}{GM}`], note: 'Chỉ dùng khi GM > 0. GM ≤ 0 thì chương trình báo "Mất ổn định".' },
      { name: 'Chu kỳ lắc ngang (QCVN 21)', ship: `${L}, ${B} – ${PARTICULARS}`, tex: [t`T_r = \dfrac{2\,C\,B}{\sqrt{GM}},\qquad C = 0{,}373 + 0{,}023\,\dfrac{B}{T} - 0{,}043\,\dfrac{L}{100}`] },
      { name: 'Cánh tay đòn ở góc nhỏ và mômen hồi phục', table: `$BM_T$ – ${HYDRO}`, tex: [t`GZ \approx GM\sin\varphi,\qquad GZ \approx \left(GM + \tfrac{1}{2}BM_T\tan^2\varphi\right)\sin\varphi`, t`M_{hp} = \Delta\,GZ`], note: 'Công thức thứ hai dùng cho mạn tàu thẳng đứng.' },
    ],
  },
  {
    title: 'Đường cong KN và GZ',
    items: [
      { name: 'Xoay mặt cắt ngang một góc φ', tex: [t`v' = v\cos\varphi + z\sin\varphi,\qquad z' = -v\sin\varphi + z\cos\varphi`], note: 'Ở mỗi góc, tìm mặt nước sao cho thể tích ngập vẫn bằng ∇.' },
      { name: 'Cánh tay đòn KN', table: '$KN$ theo $\\Delta$ và góc nghiêng – Bảng KN / GZ', tex: [t`KN(\varphi) = v_B\cos\varphi + z_B\sin\varphi`], note: '$v_B$, $z_B$ là tọa độ tâm nổi khi tàu nghiêng. Tính mỗi 5° từ 0° đến 80°, giữa các điểm nội suy bằng đường cong bậc ba.' },
      { name: 'Cánh tay đòn ổn định GZ', table: '$KN$ – Bảng KN / GZ', tex: [t`GZ(\varphi) = KN(\varphi) - (KG + FSC)\sin\varphi - |TCG|\cos\varphi`] },
      { name: 'Diện tích dưới đường cong (Simpson)', tex: [t`A = \dfrac{h}{3}\left(y_0 + 4y_1 + 2y_2 + \dots + 4y_{n-1} + y_n\right)`], note: 'Bước $h$ khoảng 0,5°, đổi ra radian.' },
    ],
  },
  {
    title: 'Tiêu chí ổn định IMO 2.2',
    items: [
      {
        name: 'Sáu tiêu chí',
        tex: [
          t`A_{0-30^\circ} \ge 0{,}055,\qquad A_{0-40^\circ} \ge 0{,}090,\qquad A_{30-40^\circ} \ge 0{,}030\ \mathrm{m\cdot rad}`,
          t`\max_{\varphi \ge 30^\circ} GZ \ge 0{,}20\ \mathrm{m},\qquad \varphi_{GZ_{max}} \ge 25^\circ,\qquad GM \ge 0{,}15\ \mathrm{m}`,
        ],
        note: `Góc 40° được thay bằng góc vào nước φf nếu φf nhỏ hơn. Tàu mẫu lấy φf = ${WEATHER.floodAngle}°.`,
      },
    ],
  },
  {
    title: 'Tiêu chuẩn thời tiết QCVN 21:2025/BGTVT',
    items: [
      { name: 'Cánh tay đòn gió', tex: [t`l_{w1} = \dfrac{P\,A\,Z}{1000\,g\,\Delta},\qquad l_{w2} = 1{,}5\,l_{w1}`], note: `$P$ = ${WEATHER.pressure} N/m²; $A$ là diện tích hứng gió; $Z$ là khoảng cách từ tâm hứng gió tới nửa mớn.` },
      { name: 'Diện tích hứng gió và tâm của nó', tex: [t`A = \sum A_i,\qquad Z = \dfrac{\sum A_i z_i}{A} - \dfrac{T}{2}`], note: 'Gồm mạn khô, miệng hầm, chồng hàng trên boong, thượng tầng, ống khói và thành mũi. Khe giữa hai chồng cạnh nhau tính như thành liên tục. Lan can, dây chằng và vật nhỏ: thêm 5% diện tích và 10% mômen tĩnh của thân tàu ở mớn tàu không (1.4.6).' },
      {
        name: 'Góc lắc về phía gió', table: `$X_1$ theo $B/T$, $X_2$ theo $C_B$, $k$ theo $100A_k/(LB)$, $S$ theo $T_r$ – Bảng 10/2.1.5 của QCVN 21; $C_B$ – ${HYDRO}`, ship: `${L}, ${B} – ${PARTICULARS}`,
        tex: [
          t`\varphi_1 = 109\,k\,X_1 X_2\sqrt{r\,S},\qquad r = \min\!\left(1,\ 0{,}73 + 0{,}6\,\dfrac{OG}{T}\right),\qquad OG = KG + FSC - T`,
        ],
        note: `$A_k$ = ${WEATHER.bilgeKeelArea} m² là diện tích vây giảm lắc. $L$ thay cho chiều dài đường nước. Góc lắc làm tròn đến độ.`,
      },
      {
        name: 'Hai diện tích so sánh',
        tex: [
          t`a = \int_{\varphi_0-\varphi_1}^{\varphi_{c1}} (l_{w2} - GZ)\,d\varphi,\qquad b = \int_{\varphi_{c1}}^{\varphi_2} (GZ - l_{w2})\,d\varphi`,
          t`GZ(\varphi_0) = l_{w1},\qquad \varphi_2 = \min(50^\circ,\ \varphi_f,\ \varphi_{c2})`,
        ],
        note: '$\\varphi_{c1}$ và $\\varphi_{c2}$ là hai góc mà đường GZ cắt $l_{w2}$.',
      },
      { name: 'Điều kiện đạt', tex: [t`b \ge a,\qquad \varphi_0 \le \min(16^\circ,\ 0{,}8\,\varphi_d)`], note: 'QCVN 21:2025/BGTVT, Phần 10, 2.1.2 và 2.1.3.' },
    ],
  },
  {
    title: 'Sức bền dọc trên nước lặng',
    items: [
      { name: 'Lực cắt và mômen uốn', tex: [t`F(x) = \int_0^x (w - b)\,dx,\qquad M(x) = \int_0^x F\,dx`], note: '$w$ là trọng lượng, $b$ là lực nổi trên mỗi mét. $M$ dương là vồng, âm là võng.' },
      { name: 'Điều kiện cân bằng khi tìm mớn và độ chúi', tex: [t`\sum w = \sum b,\qquad \sum w\,x = \sum b\,x`] },
      { name: 'Phân bố trọng lượng tàu không', ship: `$W_0$ = ${formatNumber(LIGHTSHIP.weight, 0)} t, $x_G$ = ${formatNumber(LIGHTSHIP.lcgFromAP, 2)} m từ AP – ${PARTICULARS}`, tex: [t`w_0(x) = \dfrac{W_0}{l}\left[1 + \dfrac{12\,(x_G - x_m)(x - x_m)}{l^2}\right]`], note: '$l$ và $x_m$ là chiều dài và điểm giữa vỏ, $x_G$ là trọng tâm dọc tàu không. Hàng và két rải đều trên chiều dài thật của chúng.' },
      {
        name: 'Giới hạn mômen tham chiếu (IACS UR S7, S11)', ship: `${L}, ${B}, $C_B$ ở mớn thiết kế ${formatNumber(FEEDER_DESIGN_DRAFT, 2)} m – ${PARTICULARS}`,
        tex: [
          t`C = 10{,}75 - \left(\dfrac{300 - L}{100}\right)^{1{,}5},\qquad W_{min} = C\,L^2 B\,(C_B + 0{,}7)`,
          t`M_{w,\text{vồng}} = \dfrac{190\,C\,L^2 B\,C_B}{1000},\qquad M_{w,\text{võng}} = \dfrac{110\,C\,L^2 B\,(C_B + 0{,}7)}{1000}`,
          t`M_{cp}(x) = \dfrac{1}{g}\left(\dfrac{175\,W_{min}}{1000} - M_w\right) f(x)`,
        ],
        note: '$C_B$ lấy ở mớn thiết kế, không nhỏ hơn 0,6. Giới hạn này để học tập, không thay Loading Manual.',
      },
      {
        name: 'Hệ số phân bố theo chiều dài và mức sử dụng', ship: `${L} – ${PARTICULARS}`,
        tex: [
          t`f(x) = \begin{cases} x/(0{,}4L) & x < 0{,}4L \\ 1 & 0{,}4L \le x \le 0{,}65L \\ (L - x)/(0{,}35L) & x > 0{,}65L \end{cases}`,
          t`\eta = \dfrac{|M(x)|}{M_{cp}(x)} \le 1`,
        ],
        note: `Trên ${Math.round(STRENGTH_WARN * 100)}% thì cảnh báo. Mức sử dụng xét từ $0{,}1L$ đến $0{,}9L$.`,
      },
    ],
  },
  {
    title: 'Tầm nhìn và các mức kiểm tra khác',
    items: [
      { name: 'Vùng khuất trước mũi', tex: [t`S = \dfrac{e\,(x_v - x_e)}{e - h_v} - (x_{\text{mũi}} - x_e) \le ${tn(BLIND_LIMIT, 0)}\ \mathrm{m}`], note: '$e$ và $h_v$ là độ cao của mắt người ở buồng lái và của vật che so với mặt nước; $x_e$, $x_v$ là vị trí dọc của chúng. Lấy vật che cho $S$ lớn nhất.' },
      { name: 'Tải trên một chồng', ship: `giới hạn ${STACK_LIMITS.deck} t (boong), ${STACK_LIMITS.hold} t (hầm) – ${PARTICULARS}`, tex: [t`q = \sum w_{20} + \tfrac{1}{2}\sum w_{40} \le ${STACK_LIMITS.deck}\ \mathrm{t}\ (\text{boong}),\quad ${STACK_LIMITS.hold}\ \mathrm{t}\ (\text{hầm})`], note: 'Tính riêng cho từng nửa bay; container 40 ft chia đôi cho hai nửa.' },
      {
        name: 'Tư thế tàu và điều kiện rời bến', ship: `${L} – ${PARTICULARS}`,
        tex: [
          t`|\varphi| \le ${tn(HEEL_FAIL)}^\circ\ (\text{cảnh báo từ } ${tn(HEEL_WARN)}^\circ),\qquad T_F - T_A \le ${tn(TRIM_BY_BOW_WARN)}\ \mathrm{m}`,
          t`t \le 0{,}015\,L,\qquad T_G \ge 2 + 0{,}02\,L,\qquad T_A \ge ${tn(PROPELLER_TOP)}\ \mathrm{m},\qquad T_r \ge ${MIN_ROLL_PERIOD}\ \mathrm{s}`,
        ],
        note: 'Là ngưỡng của mô hình để học tập, trừ phần mượn từ MARPOL Phụ lục I, quy định 18.',
      },
    ],
  },
  {
    title: 'Thay đổi khi xếp, dỡ, di chuyển hàng',
    items: [
      { name: 'Lượng chiếm nước và mớn', table: `$TPC$ – ${HYDRO}`, tex: [t`\Delta_1 = \Delta + \sum w_L - \sum w_D,\qquad \delta T = \dfrac{\sum w_L - \sum w_D}{100\,TPC}`], note: 'w_L là hàng xếp thêm, w_D là hàng dỡ, w_S là hàng di chuyển.' },
      { name: 'Trọng tâm mới', tex: [t`KG_1 = \dfrac{\Delta\,KG + \sum w_L z - \sum w_D z + \sum w_S\,\Delta z}{\Delta_1}`, t`TCG_1 = \dfrac{\Delta\,TCG + \sum w_L y - \sum w_D y + \sum w_S\,\Delta y}{\Delta_1}`] },
      { name: 'Thế vững và góc nghiêng mới', table: `$KM_1$ là $KM_T$ theo mớn mới – ${HYDRO}`, tex: [t`GM_1 = KM_1 - KG_1 - FSC_1,\qquad \tan\varphi_1 = \dfrac{TCG_1}{GM_1}`] },
      {
        name: 'Độ chúi và mớn hai đầu', table: `$LCF$, $MCTC$ (cột $MTC$) – ${HYDRO}`, ship: `${L} – ${PARTICULARS}`,
        tex: [
          t`\delta t = \dfrac{\sum w_L (LCF - x) - \sum w_D (LCF - x) - \sum w_S\,\Delta x}{100\,MCTC}`,
          t`T_{A1} = T_A + \delta T + \delta t\,\dfrac{LCF}{L},\qquad T_{F1} = T_F + \delta T - \delta t\,\dfrac{L - LCF}{L}`,
        ],
        note: 'Các công thức này gần đúng với lượng hàng nhỏ, dùng để giải thích trong cửa sổ Ảnh hưởng thao tác. Số trên các bảng luôn được tính lại đầy đủ.',
      },
    ],
  },
  {
    title: 'Xếp hàng tự động',
    items: [
      { name: 'Chọn ô cho từng container', ship: `${L}, ${B} – ${PARTICULARS}`, tex: [t`J = \dfrac{\left|\sum w\,y\right|}{W\,B/2} + \dfrac{\left|LCG - LCG^*\right|}{L/2}\;\to\;\min`], note: `Hàng của cảng dỡ sau xếp trước, cùng cảng thì nặng trước; lấp hết tầng dưới rồi mới lên tầng trên. $LCG^*$ = ${formatNumber(DEFAULT_TARGET_LCG, 1)} m tính từ đường vuông góc lái.` },
      { name: 'Đổi chỗ container cùng cảng', tex: [t`E = \sum \max(0,\ w_{\text{trên}} - w_{\text{dưới}}) + \dfrac{|M_x|}{300} + \dfrac{|M_y|}{30} + 0{,}02\sum w\,n\;\to\;\min`], note: 'Giảm hàng nặng nằm trên hàng nhẹ mà vẫn giữ tàu cân bằng. $M_x$, $M_y$ là mômen lệch dọc và ngang (t·m), $n$ là thứ tự tầng. Không chồng nào được vượt giới hạn tải.' },
    ],
  },
];
