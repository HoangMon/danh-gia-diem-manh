// Dữ liệu 3 vai trò chính & 10 câu mini-game trắc nghiệm cân bằng trọng số

const ROLES = {
  report: {
    id: "report",
    name: "Viết báo cáo",
    shortName: "Báo cáo",
    archetype: "Kiến trúc sư Ngôn từ & Trình bày",
    icon: "📝",
    colorVar: "var(--accent-report)",
    softVar: "var(--accent-report-soft)",
    borderVar: "var(--accent-report-border)",
    hex: "#d97706",
    tagline: "Biến dữ liệu rời rạc và kỹ thuật phức tạp thành câu chuyện sắc bén, thuyết phục.",
    traits: [
      "Tư duy hệ thống hóa ý tưởng theo mạch mở – thân – kết mạch lạc",
      "Nhạy cảm với góc nhìn người đọc, giảng viên hoặc hội đồng đánh giá",
      "Giỏi thiết kế bảng biểu, sơ đồ minh họa và tóm lược kết luận đắt giá"
    ],
    chips: ["Tổng hợp logic", "Storytelling", "Trình bày trực quan", "Bảo vệ dự án"],
    strengths: [
      "Chuyển hóa kết quả kỹ thuật khó hiểu thành báo cáo rõ ràng, dễ theo dõi",
      "Phát hiện nhanh lỗ hổng lập luận và thiếu sót về mặt cấu trúc tổng thể",
      "Tạo ấn tượng mạnh trong buổi thuyết trình, bảo vệ và tài liệu bàn giao"
    ],
    tasks: [
      "Xây dựng đề cương báo cáo, chuẩn hóa thuật ngữ và trích dẫn tài liệu",
      "Thiết kế slide trình bày, biểu đồ so sánh và tóm tắt kết luận (Executive Summary)",
      "Kết nối kết quả từ đội Code và đội Kiểm thử thành một mạch lập luận thống nhất"
    ],
    watchout:
      "Nên đồng bộ sớm với người làm thuật toán và người chạy số liệu để đảm bảo mô tả trong báo cáo phản ánh chính xác 100% thực nghiệm."
  },
  code: {
    id: "code",
    name: "Code & Thuật toán",
    shortName: "Code & Thuật toán",
    archetype: "Chiến lược gia Thuật toán & Hệ thống",
    icon: "⚡",
    colorVar: "var(--accent-code)",
    softVar: "var(--accent-code-soft)",
    borderVar: "var(--accent-code-border)",
    hex: "#4f46e5",
    tagline: "Giải mã bài toán phức tạp thành cấu trúc dữ liệu tinh gọn và mã nguồn chạy nhanh, sạch.",
    traits: [
      "Thích trừu tượng hóa vấn đề thành công thức, luồng xử lý và module rõ ràng",
      "Hứng thú với độ phức tạp thời gian/bộ nhớ, tối ưu hóa và kiến trúc code",
      "Bình tĩnh truy vết bug logic và tự động hóa các tác vụ lặp lại"
    ],
    chips: ["Tư duy thuật toán", "Tối ưu hiệu năng", "Kiến trúc code", "Giải quyết vấn đề"],
    strengths: [
      "Biến ý tưởng lý thuyết thành sản phẩm chạy thực tế với độ tin cậy cao",
      "Tối ưu tốc độ xử lý, giảm bottleneck và tổ chức mã nguồn dễ bảo trì",
      "Nhanh chóng dựng prototype để cả nhóm kiểm chứng hướng đi mới"
    ],
    tasks: [
      "Thiết kế kiến trúc phần mềm, lựa chọn thuật toán và cấu trúc dữ liệu lõi",
      "Hiện thực hóa các module xử lý chính và tối ưu hiệu năng chạy thực tế",
      "Chuẩn hóa mã nguồn, viết tài liệu kỹ thuật/API để đồng đội dễ gọi chạy giả lập"
    ],
    watchout:
      "Tránh sa đà tối ưu quá sớm (premature optimization) mà quên đóng gói đầu ra gọn gàng cho đội kiểm thử số liệu và đội viết báo cáo."
  },
  sim: {
    id: "sim",
    name: "Giả lập & Kiểm thử số liệu",
    shortName: "Giả lập & Kiểm thử",
    archetype: "Nhà Thẩm định Dữ liệu & Mô phỏng",
    icon: "📊",
    colorVar: "var(--accent-sim)",
    softVar: "var(--accent-sim-soft)",
    borderVar: "var(--accent-sim-border)",
    hex: "#059669",
    tagline: "Thiết kế kịch bản thực nghiệm chặt chẽ, bắt lỗi sai số và bảo chứng độ tin cậy bằng con số.",
    traits: [
      "Luôn đặt câu hỏi về độ tin cậy, nhiễu dữ liệu và các trường hợp biên (edge cases)",
      "Kiên nhẫn thiết kế thực nghiệm, thay đổi tham số và đối chiếu nhiều kịch bản",
      "Phát hiện bất thường ẩn trong bảng số liệu, phân phối xác suất và đường cong hội tụ"
    ],
    chips: ["Thiết kế thực nghiệm", "Phân tích sai số", "Kiểm chứng mô hình", "Thống kê dữ liệu"],
    strengths: [
      "Phát hiện sớm lỗi ngầm, hiện tượng overfitting hoặc giả định sai trong mô hình",
      "Xây dựng bộ test benchmark công bằng, tái lập được (reproducible)",
      "Cung cấp bằng chứng định lượng vững chắc giúp nhóm tự tin trước mọi câu hỏi phản biện"
    ],
    tasks: [
      "Thiết kế ma trận kịch bản giả lập, sinh dữ liệu kiểm thử và các ca biên khắc nghiệt",
      "Chạy thực nghiệm lặp lại, tính trung bình/độ lệch chuẩn và đối chiếu baseline",
      "Phân tích nguyên nhân sai lệch số liệu và xuất bộ biểu đồ thực nghiệm chuẩn xác"
    ],
    watchout:
      "Cần chốt sớm phạm vi kịch bản kiểm thử quan trọng nhất để không bị quá tải bởi hàng chục biến thể tham số sát hạn nộp."
  }
};

// Ngân hàng 24 câu hỏi tập trung hoàn toàn vào điểm mạnh cá nhân, thói quen tư duy & phản xạ tự nhiên
// (không hỏi kiến thức chuyên môn) nhưng ánh xạ chặt chẽ về 3 vai trò:
// Viết báo cáo · Code & Thuật toán · Giả lập & Kiểm thử số liệu.
// Tổng trọng số tối đa (72/vai trò) và tổng trọng số toàn bộ 96 đáp án (102/vai trò) cân bằng tuyệt đối.
const QUIZ_QUESTIONS = [
  {
    id: 1,
    phase: "Nhóm 1 · Phản xạ khởi đầu",
    category: "Phản xạ đầu tiên",
    question: "Khi bạn chuẩn bị bắt tay vào một thử thách hoàn toàn mới và khá rối rắm, cách tiếp cận tự nhiên nhất của bạn là gì?",
    context: "Chưa có hướng dẫn cụ thể, bạn được tự do chọn bước đi đầu tiên theo đúng bản năng của mình.",
    options: [
      {
        text: "Tóm tắt lại mục tiêu lớn thành vài gạch đầu dòng thật dễ hiểu để nhìn rõ bức tranh tổng thể.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Chia nhỏ vấn đề thành từng bước logic rõ ràng rồi tìm cách xử lý gọn và nhanh nhất.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Thử đặt ra vài tình huống giả định 'nếu làm thế này thì chuyện gì xảy ra?' để lường trước rủi ro.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Gom hết thông tin đang có, rà lại xem chỗ nào còn mơ hồ hoặc thiếu cơ sở nhất rồi mới đi tiếp.",
        weights: { report: 1, code: 1, sim: 2 }
      }
    ]
  },
  {
    id: 2,
    phase: "Nhóm 1 · Phong cách tư duy",
    category: "Cách bạn truyền đạt",
    question: "Nếu cần giải thích một chủ đề khó cho một người bạn chưa biết gì về nó, bạn thường làm thế nào?",
    context: "Bạn chỉ có 3 phút trò chuyện để giúp họ nắm được ý chính.",
    options: [
      {
        text: "Kể thành một câu chuyện có mở – thân – kết, kèm ví dụ đời thường hoặc vẽ nhanh sơ đồ dễ hình dung.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Rút gọn thành quy tắc cốt lõi 'nếu A thì B' để họ nắm nguyên lý rồi tự suy ra các phần còn lại.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Đưa ra vài con số, dẫn chứng cụ thể hoặc so sánh trực tiếp hai trường hợp thật để họ thấy sự khác biệt.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Hỏi xem họ đang thắc mắc chỗ nào trước, rồi vừa ví dụ vừa dẫn chứng ngắn gọn đúng trọng tâm.",
        weights: { report: 2, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 3,
    phase: "Nhóm 1 · Phong cách tư duy",
    category: "Phản xạ trước thông tin",
    question: "Ai đó hào hứng chia sẻ với bạn một mẹo hoặc kết quả 'nghe quá hoàn hảo, gần như không có nhược điểm'. Bạn thường nghĩ gì đầu tiên?",
    context: "Mọi người xung quanh có vẻ đều tin ngay từ lần nghe đầu tiên.",
    options: [
      {
        text: "Chú ý xem cách họ trình bày có thuyết phục không và điều này mang lại ý nghĩa gì cho mọi người.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Tò mò muốn mổ xẻ cơ chế bên trong: tại sao cách đó lại hiệu quả như vậy, nguyên lý vận hành là gì?",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Tự động bật chế độ kiểm chứng: thử nghĩ ngay 2–3 ngoại lệ hoặc điều kiện thực tế có thể làm nó sai.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Hỏi kỹ xem kết quả đó được rút ra từ mấy lần thử và trong hoàn cảnh nào trước khi quyết định tin.",
        weights: { report: 1, code: 1, sim: 2 }
      }
    ]
  },
  {
    id: 4,
    phase: "Nhóm 1 · Động lực cá nhân",
    category: "Cảm giác thỏa mãn",
    question: "Sau khi hoàn thành một việc khó, khoảnh khắc nào khiến bạn cảm thấy 'đã' và tự hào về bản thân nhất?",
    context: "Không xét đến điểm số hay phần thưởng, chỉ tính cảm xúc thật của riêng bạn.",
    options: [
      {
        text: "Khi người khác nghe hoặc đọc sản phẩm của mình xong liền gật gù: 'Bạn trình bày dễ hiểu và cuốn thật!'",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Khi tự mình giải ra một nút thắt hóc búa bằng cách làm thông minh, gọn gàng hơn hẳn cách cũ.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Khi phát hiện ra một lỗi ẩn hoặc chi tiết bất hợp lý mà không ai để ý, giúp tránh được sai sót lớn.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Khi mọi mảnh ghép rời rạc cuối cùng khớp vào nhau trơn tru và cả nhóm đều hài lòng.",
        weights: { report: 1, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 5,
    phase: "Nhóm 1 · Đời sống & Thói quen",
    category: "Vai trò tự nhiên",
    question: "Nhóm bạn thân lên kế hoạch đi du lịch 3 ngày tự túc. Không ai phân công, bạn thường tự nguyện ôm phần việc nào?",
    context: "Cả nhóm đang có rất nhiều ý tưởng nhưng chưa thành lịch trình cụ thể.",
    options: [
      {
        text: "Tổng hợp ý kiến mọi người thành một bản lịch trình đẹp mắt, rõ giờ giấc và thuyết phục cả nhóm chốt chung.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Sắp xếp tuyến đường di chuyển tối ưu nhất để đi được nhiều điểm mà không bị vòng vèo hay tốn thời gian.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "So sánh bảng giá, kiểm tra đánh giá thực tế, dự trù phát sinh và chuẩn bị phương án dự phòng nếu trời mưa.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Tạo một bảng mẫu có sẵn công thức để mọi người điền lựa chọn rồi tự động xếp lịch và chia chi phí.",
        weights: { report: 1, code: 2, sim: 1 }
      }
    ]
  },
  {
    id: 6,
    phase: "Nhóm 1 · Đời sống & Thói quen",
    category: "Sở thích tư duy",
    question: "Nếu được chọn một kiểu trò chơi trí tuệ để giải trí cuối tuần, kiểu nào giữ chân bạn lâu nhất?",
    context: "Hãy chọn hoạt động khiến bạn dễ tập trung và quên cả thời gian.",
    options: [
      {
        text: "Trò chơi kể chuyện, nhập vai, tranh biện hoặc sáng tạo nội dung cần sự khéo léo trong ngôn từ và ý tưởng.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Game giải đố logic, xếp hình chiến thuật, cờ vua hoặc những màn chơi đòi hỏi tìm lời giải tối ưu.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Game phá án tìm manh mối, quản lý tài nguyên hoặc soi chi tiết mâu thuẫn trong các tình huống giả định.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Trò chơi xây dựng hệ thống nơi bạn vừa thiết kế quy tắc vừa thử nghiệm xem nó vận hành có cân bằng không.",
        weights: { report: 1, code: 2, sim: 1 }
      }
    ]
  },
  {
    id: 7,
    phase: "Nhóm 2 · Xử lý tình huống",
    category: "Cách nhìn ra lỗi",
    question: "Khi đọc lại bài làm hoặc kế hoạch của người khác để góp ý, loại lỗi nào thường 'đập vào mắt' bạn đầu tiên?",
    context: "Bạn chỉ cần xem lướt qua một lần theo phản xạ tự nhiên.",
    options: [
      {
        text: "Ý tưởng trình bày lủng củng, thiếu điểm nhấn, đọc xong vẫn chưa rõ người viết muốn chốt điều gì.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Các bước thực hiện rườm rà, lặp lại thừa thãi hoặc có chỗ suy luận bị nhảy cóc thiếu logic.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Thông tin thiếu căn cứ, so sánh khập khiễng hoặc bỏ sót những trường hợp bất thường dễ xảy ra ngoài thực tế.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Phần mở đầu nói một kiểu nhưng kết quả cuối cùng lại không khớp với mục tiêu ban đầu.",
        weights: { report: 1, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 8,
    phase: "Nhóm 2 · Xử lý tình huống",
    category: "Phản xạ dưới áp lực",
    question: "Nhóm chỉ còn 1 ngày là đến hạn chót mà mọi người đều đang rối. Cách đóng góp hiệu quả nhất của bạn lúc đó là gì?",
    context: "Ai cũng cần phát huy đúng thế mạnh nhanh nhất của mình để cả nhóm kịp về đích.",
    options: [
      {
        text: "Gom hết phần việc của mọi người lại, gọt giũa câu chữ, sắp xếp bố cục thật chỉn chu để kịp đem đi trình bày.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Tập trung toàn lực gỡ nút thắt khó nhất đang làm cả nhóm bị kẹt, bỏ qua chi tiết phụ để thông luồng trước.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Bình tĩnh rà soát lại toàn bộ các chi tiết quan trọng, kiểm tra chéo từng mục để chắc chắn không dính lỗi ngớ ngẩn.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Đứng ra điều phối nhanh xem khâu nào đang chậm nhất để nhảy vào hỗ trợ kịp thời cho mọi người.",
        weights: { report: 1, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 9,
    phase: "Nhóm 2 · Giao tiếp & Hợp tác",
    category: "Vũ khí thuyết phục",
    question: "Trong một cuộc thảo luận nhóm có hai luồng ý kiến trái ngược, bạn thường dùng 'vũ khí' nào để thuyết phục mọi người?",
    context: "Bạn thực sự tin phương án của mình hợp lý hơn.",
    options: [
      {
        text: "Diễn đạt mạch lạc lợi ích cốt lõi, kể ví dụ dễ đồng cảm và tóm gọn vấn đề để mọi người thấy ngay sự hợp lý.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Phân tích từng bước nguyên nhân – hệ quả chặt chẽ đến mức đối phương không tìm được lỗ hổng lập luận.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Đưa ra bằng chứng, số liệu thực tế hoặc đề nghị thử nghiệm nhanh cả hai phương án rồi so sánh kết quả.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Lắng nghe lý lẽ của bên kia, chắt lọc điểm đúng của cả hai rồi tổng hợp thành một phương án dung hòa.",
        weights: { report: 2, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 10,
    phase: "Nhóm 2 · Chân dung cá nhân",
    category: "Ấn tượng trong mắt người khác",
    question: "Nếu hỏi những người từng làm việc chung với bạn, họ thường công nhận điểm mạnh rõ nhất của bạn là câu nào?",
    context: "Hãy nghĩ đến lời nhận xét bạn nghe lặp lại nhiều nhất từ bạn bè, đồng đội.",
    options: [
      {
        text: "'Ý tưởng rối đến đâu đưa bạn này sắp xếp lại cũng thành một câu chuyện rõ ràng, đẹp mắt và dễ hiểu.'",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "'Gặp bài toán hóc búa hay cần tìm cách làm thông minh, tối ưu hơn thì cứ hỏi bạn này là ra hướng giải.'",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "'Muốn chắc ăn không bị hớ hay bỏ sót sai sót ngầm thì cứ đưa bạn này kiểm tra và thử lại kỹ càng.'",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "'Bạn này khá linh hoạt, việc gì cũng bắt nhịp nhanh và hay làm cầu nối giữ nhịp cho cả đội.'",
        weights: { report: 1, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 11,
    phase: "Nhóm 2 · Cách học điều mới",
    category: "Phong cách tiếp thu",
    question: "Khi tự học một kỹ năng hoặc luật chơi mới mà không có ai kèm, cách học nào giúp bạn nắm nhanh nhất?",
    context: "Bạn có 1 tiếng buổi tối để tự mày mò từ con số 0.",
    options: [
      {
        text: "Đọc phần tổng quan, xem bản tóm tắt ý chính rồi ghi chép lại bằng ngôn ngữ dễ hiểu của riêng mình.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Tìm hiểu quy luật cốt lõi rồi tự tháo ra lắp lại từng bước để hiểu rõ nguyên lý vận hành.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Tự thử làm vài trường hợp khác nhau, cố tình thử cả cách làm sai xem kết quả thay đổi thế nào.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Xây một ví dụ nhỏ chạy thử từ đầu đến cuối để vừa hiểu nguyên lý vừa kiểm chứng thực tế.",
        weights: { report: 1, code: 2, sim: 1 }
      }
    ]
  },
  {
    id: 12,
    phase: "Nhóm 2 · Ghi chép & Tổ chức",
    category: "Cách sắp xếp thông tin",
    question: "Nhìn vào sổ tay hoặc ghi chú cá nhân của bạn sau một buổi họp dài, người khác thường thấy kiểu trình bày nào?",
    context: "Buổi họp có rất nhiều ý kiến đan xen và kéo dài hơn 1 tiếng.",
    options: [
      {
        text: "Có tiêu đề rõ ràng, phân mục gọn gàng, tô đậm ý chốt và tóm gọn thành 3–5 điểm hành động dễ đọc lại.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Các mũi tên nối nhân – quả, sơ đồ nhánh logic rút gọn chỉ giữ lại cấu trúc cốt lõi nhất.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Các con số, mốc thời gian, dấu chấm hỏi đánh dấu chỗ còn mâu thuẫn hoặc cần kiểm chứng lại sau buổi họp.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Một bảng tổng hợp ngắn gọn nối rõ ý tưởng chính với các câu hỏi cần kiểm tra tiếp theo.",
        weights: { report: 2, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 13,
    phase: "Nhóm 3 · Ra quyết định",
    category: "Thói quen cân nhắc",
    question: "Khi định mua một món đồ khá đắt tiền (như laptop, điện thoại hoặc xe), bạn dành nhiều thời gian nhất cho bước nào?",
    context: "Có hàng chục mẫu mã và lời quảng cáo hấp dẫn trên mạng.",
    options: [
      {
        text: "Xem các bài tổng hợp so sánh ngắn gọn để nắm nhanh ưu – nhược điểm tổng thể và trải nghiệm sử dụng.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Soi thông số cốt lõi, hiệu năng trên giá tiền để tìm ra lựa chọn tối ưu nhất trong đúng ngân sách.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Đọc kỹ các đánh giá 1–2 sao, kiểm tra lỗi vặt sau thời gian dài sử dụng xem quảng cáo có nói quá không.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Lập bảng chấm điểm theo tiêu chí rõ ràng rồi đối chiếu thêm phản hồi thực tế của người đã dùng lâu.",
        weights: { report: 1, code: 1, sim: 2 }
      }
    ]
  },
  {
    id: 14,
    phase: "Nhóm 3 · Nhịp làm việc",
    category: "Trạng thái tập trung sâu",
    question: "Kiểu việc nào khiến bạn có thể ngồi tập trung liên tục 2 tiếng đồng hồ mà không thấy chán?",
    context: "Không bị ai làm phiền, bạn được toàn quyền chọn việc mình thích nhất.",
    options: [
      {
        text: "Biên tập, sắp xếp lại một nội dung lộn xộn thành bài trình bày mạch lạc, sáng sủa và có sức nặng.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Đắm mình vào một câu đố hoặc bài toán logic khó cho đến khi nghĩ ra lời giải gọn đẹp nhất.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Rà soát một tập thông tin, đối chiếu từng kịch bản thử nghiệm để tìm ra quy luật ẩn hoặc điểm bất thường.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Luân phiên giữa nhiều đầu việc nhỏ để giữ cho cả bức tranh chung luôn vận hành đều nhịp.",
        weights: { report: 1, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 15,
    phase: "Nhóm 3 · Phản xạ cải tiến",
    category: "Gặp quy trình rườm rà",
    question: "Khi phải làm một công việc lặp đi lặp lại rất tốn công sức, suy nghĩ đầu tiên nảy ra trong đầu bạn là gì?",
    context: "Việc này mỗi tuần cả nhóm đều phải làm ít nhất một lần.",
    options: [
      {
        text: "Viết lại hướng dẫn thật ngắn gọn, trực quan để ai làm cũng hiểu ngay và đỡ nhầm lẫn.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Nghĩ ngay cách cắt bớt bước thừa, tạo mẹo hoặc quy trình rút gọn để làm nhanh gấp 3–4 lần.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Đo xem mỗi bước đang mất bao lâu và hay sai ở khâu nào nhất rồi mới sửa đúng chỗ gây lỗi.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Thiết kế lại quy trình gọn hơn rồi thử áp dụng trong 1 tuần để đo xem có thực sự nhanh hơn không.",
        weights: { report: 1, code: 2, sim: 1 }
      }
    ]
  },
  {
    id: 16,
    phase: "Nhóm 3 · Giao tiếp nhóm",
    category: "Gỡ rối cuộc họp",
    question: "Cuộc họp nhóm bị kéo dài vì mọi người nói vòng vo, ai cũng có lý riêng. Bạn thường bước vào gỡ rối bằng cách nào?",
    context: "Đã quá giờ họp 20 phút mà cả nhóm vẫn chưa chốt được hướng đi.",
    options: [
      {
        text: "Tóm tắt lại ý chính của từng người thành 2–3 phương án rõ ràng để cả nhóm nhìn chung một bức tranh và chốt nhanh.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Chỉ thẳng ra nút thắt logic cốt lõi đang khiến mọi người bất đồng và đề xuất tiêu chí chọn hướng hợp lý nhất.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Hỏi xem mỗi phương án có bằng chứng hoặc ví dụ thực tế nào chứng minh sẽ chạy ổn không để loại bớt cảm tính.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Ghi nhanh các điểm đồng thuận lên bảng trước rồi lần lượt giải quyết từng điểm còn khác biệt.",
        weights: { report: 2, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 17,
    phase: "Nhóm 3 · Quản trị rủi ro",
    category: "Trước giờ G",
    question: "Nhóm sắp có một buổi trình bày hoặc sự kiện quan trọng vào ngày mai. Tối nay bạn sẽ lo kiểm tra điều gì nhất?",
    context: "Mọi thứ về cơ bản đã chuẩn bị xong khoảng 90%.",
    options: [
      {
        text: "Chạy thử mạch mở đầu – kết thúc, gọt lại câu từ chuyển ý để buổi trình bày thật cuốn hút và đúng giờ.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Kiểm tra lại trình tự vận hành các phần sao cho logic liền mạch, không bị khựng giữa các khâu.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Nghĩ ra mọi sự cố có thể xảy ra (mất mạng, lỗi file, câu hỏi khó ngoài dự kiến) và test sẵn phương án dự phòng.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Chạy duyệt tổng thể một lượt từ đầu đến cuối như thật để vừa canh giờ vừa bắt sớm lỗi phát sinh.",
        weights: { report: 1, code: 1, sim: 2 }
      }
    ]
  },
  {
    id: 18,
    phase: "Nhóm 3 · Ghi nhận cá nhân",
    category: "Lời khen chạm cảm xúc",
    question: "Giả sử nhận được một lời khen thật lòng sau một dự án, câu nào khiến bạn mỉm cười lâu nhất?",
    context: "Cả 4 lời khen đều chân thành, hãy chọn câu chạm đúng niềm tự hào của bạn.",
    options: [
      {
        text: "'Nhờ bạn mà mọi thứ trở nên cực kỳ rõ ràng, nghe xong là thấy thuyết phục ngay!'",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "'Cách bạn xử lý bài toán này thông minh thật, gọn hơn hẳn mọi hướng trước đó!'",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "'May mà có bạn kiểm tra kỹ và phát hiện ra điểm lệch đó, không thì cả nhóm đã kết luận nhầm!'",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "'Có bạn trong nhóm thấy yên tâm hẳn vì khâu nào cũng kết nối ăn khớp với nhau!'",
        weights: { report: 1, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 19,
    phase: "Nhóm 4 · Phản xạ sự cố",
    category: "Đồ dùng gặp trục trặc",
    question: "Một thiết bị hoặc ứng dụng quen thuộc bỗng dưng hoạt động kỳ lạ. Phản xạ tự nhiên của bạn là gì?",
    context: "Chưa cần nhờ ai giúp ngay, bạn có 10 phút tự xem thử.",
    options: [
      {
        text: "Tra nhanh bài hướng dẫn tổng hợp các lỗi phổ biến để xem triệu chứng này thuộc trường hợp nào.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Lần ngược lại chuỗi nguyên nhân: trước khi nó lỗi mình vừa làm bước gì, bộ phận nào tác động bộ phận nào.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Thử lặp lại thao tác trong vài điều kiện khác nhau để xem lỗi xảy ra cố định hay chỉ xuất hiện ngẫu nhiên.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Khoanh vùng nguyên nhân chính rồi thử tắt/bật từng yếu tố một để xác nhận đúng thủ phạm.",
        weights: { report: 1, code: 2, sim: 1 }
      }
    ]
  },
  {
    id: 20,
    phase: "Nhóm 4 · Tiêu chuẩn cá nhân",
    category: "Điều dễ khiến bạn khó chịu",
    question: "Trong 4 tình huống dưới đây khi làm việc chung, điều nào khiến bạn 'ngứa mắt' và muốn sửa ngay lập tức?",
    context: "Phản xạ khó chịu thường tiết lộ rất rõ tiêu chuẩn cao nhất của bản thân bạn.",
    options: [
      {
        text: "Một bài trình bày nội dung tốt nhưng chữ nghĩa lộn xộn, bố cục xấu, đọc mãi không thấy ý chính đâu.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Một cách làm dài dòng, chắp vá, làm thủ công 10 bước trong khi chỉ cần 2 bước thông minh là xong.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Một kết luận nói rất chắc nịch nhưng không hề kiểm chứng, số liệu ước chừng đại khái hoặc bỏ qua trường hợp xấu.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Một kế hoạch nói rất hay nhưng các phần rời rạc, không liên kết được với nhau.",
        weights: { report: 2, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 21,
    phase: "Nhóm 4 · Niềm tin & Bằng chứng",
    category: "Điều thuyết phục được bạn",
    question: "Điều gì đủ sức thuyết phục bạn thay đổi hoàn toàn quan điểm cũ về một vấn đề?",
    context: "Bạn từng giữ quan điểm cũ suốt một thời gian dài.",
    options: [
      {
        text: "Một góc nhìn mới mẻ, được diễn giải sâu sắc và đặt vào bức tranh tổng thể hợp tình hợp lý.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Một chuỗi lập luận logic sắc bén chỉ ra rõ ràng chỗ sai cốt lõi trong cách suy nghĩ cũ của mình.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Kết quả thực nghiệm rõ ràng hoặc con số đối chứng khách quan không thể chối cãi từ thực tế.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Cả lập luận hợp lý lẫn ít nhất một dẫn chứng kiểm nghiệm cụ thể đi kèm.",
        weights: { report: 1, code: 1, sim: 2 }
      }
    ]
  },
  {
    id: 22,
    phase: "Nhóm 4 · Phong cách đời thường",
    category: "Thử thách nấu món mới",
    question: "Nếu cuối tuần bạn nấu một món ăn mới đãi nhóm bạn, phong cách vào bếp nào giống bạn nhất?",
    context: "Một tình huống đời thường để nhìn rõ nhịp làm việc tự nhiên của bạn!",
    options: [
      {
        text: "Chú trọng cách bày biện ra đĩa thật đẹp mắt, kể chuyện món ăn và tạo không khí vui vẻ khi mọi người thưởng thức.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Tối ưu trình tự sơ chế – đun nấu song song để ra món nhanh nhất, gọn bếp nhất mà vẫn đúng kỹ thuật.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Cân đo tỷ lệ gia vị cẩn thận, nếm thử qua từng công đoạn và điều chỉnh chính xác trước khi dọn lên bàn.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Chuẩn hóa công thức gọn gàng rồi nếm thử chỉnh vị từng chút để lần sau nấu lại vẫn ngon y hệt.",
        weights: { report: 1, code: 2, sim: 1 }
      }
    ]
  },
  {
    id: 23,
    phase: "Nhóm 4 · Ẩn dụ vai trò",
    category: "Ê-kíp làm phim",
    question: "Nếu ví cả nhóm dự án như một ê-kíp làm phim, bạn thấy mình hợp đóng vai nào nhất?",
    context: "Chọn vai trò khiến bạn thấy tự nhiên nhất chứ không cần cố gồng.",
    options: [
      {
        text: "Đạo diễn / Biên kịch — giữ mạch câu chuyện hấp dẫn, đảm bảo khán giả xem xong hiểu trọn thông điệp.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Kiến trúc sư kỹ xảo & cơ chế — thiết kế hệ thống hậu trường tinh vi để những cảnh khó nhất chạy mượt mà.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Nhà phê bình / Kiểm duyệt chất lượng — soi từng khung hình tìm hạt sạn, lỗi logic và đo phản ứng khán giả thử.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Nhà sản xuất kết nối — gắn kết ý tưởng kịch bản với thực tế triển khai để bộ phim ra rạp đúng hẹn.",
        weights: { report: 2, code: 1, sim: 1 }
      }
    ]
  },
  {
    id: 24,
    phase: "Nhóm 4 · Tổng kết bản thân",
    category: "Siêu năng lực muốn nâng cấp",
    question: "Nếu được tặng thêm một 'siêu năng lực' để làm việc nhóm đỉnh hơn nữa, bạn sẽ nâng cấp thế mạnh nào của mình?",
    context: "Câu hỏi cuối cùng để khóa lại bản đồ điểm mạnh cá nhân của bạn!",
    options: [
      {
        text: "Khả năng biến mọi chủ đề khô khan, khó hiểu thành bài thuyết trình khiến bất kỳ ai cũng bị cuốn hút.",
        weights: { report: 3, code: 0, sim: 0 }
      },
      {
        text: "Khả năng nhìn xuyên qua bài toán rối rắm và lập tức tìm ra lời giải tối ưu nhất trong vài phút.",
        weights: { report: 0, code: 3, sim: 0 }
      },
      {
        text: "Khả năng nhìn ra ngay sai số ẩn, rủi ro tiềm tàng và dự đoán chính xác điều gì xảy ra khi thử thực tế.",
        weights: { report: 0, code: 0, sim: 3 }
      },
      {
        text: "Khả năng đánh giá khách quan điểm mạnh – điểm yếu của mọi phương án để ra quyết định chuẩn xác nhất.",
        weights: { report: 1, code: 1, sim: 2 }
      }
    ]
  }
];

const SELF_CHECK_SKILLS = [
  {
    id: "s1",
    role: "report",
    title: "Sắp xếp ý tưởng & Diễn đạt mạch lạc",
    desc: "Biến thông tin rời rạc thành câu chuyện có đầu có đuôi, dễ đọc và dễ thuyết phục."
  },
  {
    id: "s2",
    role: "report",
    title: "Thẩm mỹ trình bày & Giao tiếp trước đám đông",
    desc: "Có gu bố cục gọn gàng, biết chọn điểm nhấn trực quan và tự tin truyền tải ý chính."
  },
  {
    id: "s3",
    role: "code",
    title: "Giải đố logic & Tìm cách làm tối ưu",
    desc: "Thích phân rã vấn đề phức tạp thành các bước gọn nhẹ, tìm ra quy luật và đường đi nhanh nhất."
  },
  {
    id: "s4",
    role: "code",
    title: "Tập trung sâu & Xây dựng quy trình rõ ràng",
    desc: "Bền bỉ gỡ các nút thắt hóc búa và thích biến việc lặp lại thành quy tắc vận hành trơn tru."
  },
  {
    id: "s5",
    role: "sim",
    title: "Tư duy phản biện & Lường trước tình huống lạ",
    desc: "Luôn đặt câu hỏi 'nếu xảy ra ngoại lệ thì sao?' và thích thử nghiệm nhiều kịch bản khác nhau."
  },
  {
    id: "s6",
    role: "sim",
    title: "Tỉ mỉ, nhạy với sai lệch & Tin vào bằng chứng",
    desc: "Dễ phát hiện chi tiết bất hợp lý, thích đối chiếu thực tế và kiểm chứng kỹ trước khi kết luận."
  }
];

const DEMO_TEAM_MEMBERS = [
  {
    id: "demo-1",
    name: "Minh Anh",
    scores: { report: 25, code: 8, sim: 12 },
    percents: { report: 56, code: 18, sim: 26 },
    primaryRole: "report",
    timestamp: Date.now() - 3600000
  },
  {
    id: "demo-2",
    name: "Quốc Bảo",
    scores: { report: 7, code: 26, sim: 11 },
    percents: { report: 16, code: 59, sim: 25 },
    primaryRole: "code",
    timestamp: Date.now() - 1800000
  },
  {
    id: "demo-3",
    name: "Thảo Vy",
    scores: { report: 11, code: 10, sim: 24 },
    percents: { report: 24, code: 22, sim: 54 },
    primaryRole: "sim",
    timestamp: Date.now() - 900000
  }
];
