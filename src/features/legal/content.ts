// Nội dung trang Quyền riêng tư và Điều khoản (vi + en). Văn bản dài nên để thành dữ liệu theo ngôn ngữ,
// không tách thành từng khoá i18n. Khi đổi cách app thu thập/lưu dữ liệu, phải sửa ở đây và đổi UPDATED.

export const UPDATED = '2026-12-15';

export type Block = { p: string } | { list: string[] };
export interface Section {
  title: string;
  blocks: Block[];
}
export interface LegalDoc {
  title: string;
  intro: string;
  sections: Section[];
}

type Lang = 'vi' | 'en';

const privacyVi: LegalDoc = {
  title: 'Chính sách quyền riêng tư',
  intro:
    'RSS Reader là ứng dụng đọc RSS ưu tiên lưu trên máy bạn. Bạn dùng được mà không cần tài khoản. RSS Reader không có quảng cáo, không bán dữ liệu, không dùng cookie theo dõi hay công cụ phân tích hành vi.',
  sections: [
    {
      title: '1. Dữ liệu lưu trên máy của bạn',
      blocks: [
        { p: 'Nguồn tin, thư mục, bài viết đã tải, trạng thái đã đọc/đã lưu, vị trí đọc và nghe, cài đặt được lưu trong bộ nhớ của trình duyệt (IndexedDB, localStorage). Chúng tôi không nhìn thấy những dữ liệu này.' },
        { p: 'Bạn xoá chúng bằng cách xoá dữ liệu trang web trong trình duyệt hoặc gỡ ứng dụng.' }
      ]
    },
    {
      title: '2. Khi bạn tạo tài khoản (không bắt buộc)',
      blocks: [
        { p: 'Tài khoản chỉ dùng để đồng bộ giữa các thiết bị của bạn. Máy chủ lưu:' },
        {
          list: [
            'Email, tên hiển thị và mật khẩu (chỉ lưu dạng đã băm, không ai đọc được).',
            'Danh sách nguồn tin: địa chỉ, tên, thư mục, tuỳ chọn tải toàn bài, trạng thái ẩn khỏi dòng chung.',
            'Thư mục; trạng thái từng bài (đã đọc, đã lưu, đã ẩn, vị trí đọc/nghe) gắn với mã bài; mốc "đã đọc tới" của mỗi nguồn.',
            'Cài đặt giao diện và đọc.',
            'Danh sách thiết bị đã đăng nhập: tên trình duyệt và hệ điều hành (suy ra từ thông tin trình duyệt) và lần dùng gần nhất.'
          ]
        },
        { p: 'Nội dung bài viết không được gửi lên máy chủ. Chúng tôi không dùng dữ liệu tài khoản cho mục đích nào khác ngoài đồng bộ, và không chia sẻ cho bên thứ ba.' }
      ]
    },
    {
      title: '3. Máy chủ tải tin (proxy)',
      blocks: [
        { p: 'Nhiều trang không cho trình duyệt tải trực tiếp nguồn tin. Khi đó, RSS Reader gửi địa chỉ nguồn tin (hoặc trang bài viết, khi bạn tải toàn bài) qua máy chủ proxy của RSS Reader để tải hộ.' },
        { p: 'Proxy chỉ chuyển tiếp, không lưu nội dung. Nhật ký kỹ thuật chỉ ghi tên miền được tải, mã kết quả và thời gian xử lý; không ghi địa chỉ IP hay đường dẫn đầy đủ. Địa chỉ IP chỉ được giữ tạm trong bộ nhớ để giới hạn tần suất truy cập.' }
      ]
    },
    {
      title: '4. Các bên khác mà ứng dụng kết nối tới',
      blocks: [
        {
          list: [
            'Các trang nguồn tin bạn thêm: trình duyệt tải nguồn tin, hình ảnh và biểu tượng trực tiếp từ trang đó, nên họ thấy địa chỉ IP của bạn. RSS Reader không gửi kèm trang bạn đang xem (referrer).',
            'YouTube (youtube-nocookie.com): chỉ khi bạn bấm phát video.',
            'Cloudflare: đứng trước máy chủ của RSS Reader (tên miền, HTTPS, chống tấn công), xử lý địa chỉ IP và thông tin kỹ thuật của yêu cầu.',
            'hnrss.org: nếu bạn thêm các mục Hacker News dùng dịch vụ này.',
            'Sentry (sentry.io): khi app gặp lỗi, gửi thông tin kỹ thuật để sửa lỗi — loại lỗi, dòng mã, trình duyệt, hệ điều hành, trang trong app (không có query). Địa chỉ nguồn tin, nội dung bài, email và tài khoản bị loại bỏ trước khi gửi; Sentry được cấu hình không lưu địa chỉ IP. Tắt được trong Cài đặt → Dữ liệu → Gửi báo cáo lỗi.',
            'Google: chỉ khi bạn chọn đăng nhập bằng Google (nếu tính năng được bật).'
          ]
        }
      ]
    },
    {
      title: '5. Lưu trữ và bảo mật',
      blocks: [
        {
          list: [
            'Mọi kết nối dùng HTTPS. Mỗi tài khoản chỉ đọc và ghi được dữ liệu của chính mình.',
            'Máy chủ không ghi địa chỉ IP vào nhật ký yêu cầu.',
            'Dữ liệu tài khoản được sao lưu hằng ngày, mỗi bản giữ tối đa 7 ngày.'
          ]
        }
      ]
    },
    {
      title: '6. Quyền của bạn',
      blocks: [
        {
          list: [
            'Xem và sửa dữ liệu ngay trong ứng dụng; xuất danh sách nguồn ra file OPML trong Cài đặt.',
            'Xoá tài khoản trong màn Tài khoản: toàn bộ dữ liệu trên máy chủ bị xoá ngay; các bản sao lưu cũ tự hết hạn trong tối đa 7 ngày.',
            'Đăng xuất một thiết bị khác từ danh sách thiết bị.',
            'Với yêu cầu khác về dữ liệu cá nhân, hãy liên hệ theo mục bên dưới.'
          ]
        }
      ]
    },
    {
      title: '7. Trẻ em',
      blocks: [{ p: 'Nếu bạn chưa đủ 16 tuổi, hãy dùng RSS Reader không cần tài khoản, hoặc tạo tài khoản khi có sự đồng ý của cha mẹ hoặc người giám hộ.' }]
    },
    {
      title: '8. Thay đổi chính sách',
      blocks: [{ p: 'Khi chính sách thay đổi, ngày cập nhật ở đầu trang sẽ đổi theo. Với thay đổi quan trọng về cách dùng dữ liệu, chúng tôi sẽ thông báo trong ứng dụng.' }]
    }
  ]
};

const privacyEn: LegalDoc = {
  title: 'Privacy Policy',
  intro:
    'RSS Reader is a local-first feed reader. You can use it without an account. RSS Reader has no ads, does not sell data, and uses no tracking cookies or behavioural analytics.',
  sections: [
    {
      title: '1. Data stored on your device',
      blocks: [
        { p: 'Your feeds, folders, downloaded articles, read/saved status, reading and listening positions, and settings are stored in your browser (IndexedDB, localStorage). We cannot see this data.' },
        { p: 'You can remove it by clearing this site’s data in your browser or uninstalling the app.' }
      ]
    },
    {
      title: '2. If you create an account (optional)',
      blocks: [
        { p: 'An account is used only to sync between your devices. The server stores:' },
        {
          list: [
            'Email, display name and password (stored only as a hash that nobody can read).',
            'Your feeds: address, title, folder, full-article option, and whether it is hidden from combined streams.',
            'Folders; per-article status (read, saved, hidden, reading/listening position) keyed by article ID; each feed’s “read up to” marker.',
            'Display and reading settings.',
            'Signed-in devices: browser and operating system name (derived from the browser’s user agent) and last seen time.'
          ]
        },
        { p: 'Article content is never uploaded. We use account data only for syncing and do not share it with third parties.' }
      ]
    },
    {
      title: '3. Fetch proxy',
      blocks: [
        { p: 'Many sites do not let browsers load their feeds directly. In that case RSS Reader sends the feed address (or the article page, when you load the full article) through RSS Reader’s proxy server to fetch it for you.' },
        { p: 'The proxy only relays and stores no content. Its technical log records the domain fetched, the result code and the processing time — not your IP address or the full URL. Your IP address is held briefly in memory for rate limiting only.' }
      ]
    },
    {
      title: '4. Other parties the app connects to',
      blocks: [
        {
          list: [
            'Sites whose feeds you add: your browser loads feeds, images and icons directly from them, so they see your IP address. RSS Reader does not send the page you are on (referrer).',
            'YouTube (youtube-nocookie.com): only when you press play on a video.',
            'Cloudflare: sits in front of RSS Reader’s servers (domain, HTTPS, attack protection) and processes IP addresses and technical request data.',
            'hnrss.org: if you add Hacker News sections served by it.',
            'Sentry (sentry.io): when the app hits an error, it sends technical details so the bug can be fixed — error type, code line, browser, operating system, app page (without query). Feed addresses, article content, email and account details are removed before sending, and Sentry is set not to store IP addresses. You can turn this off in Settings → Data → Send error reports.',
            'Google: only if you choose to sign in with Google (when that option is enabled).'
          ]
        }
      ]
    },
    {
      title: '5. Storage and security',
      blocks: [
        {
          list: [
            'All connections use HTTPS. Each account can only read and write its own data.',
            'The server does not log IP addresses with requests.',
            'Account data is backed up daily; each backup is kept for at most 7 days.'
          ]
        }
      ]
    },
    {
      title: '6. Your rights',
      blocks: [
        {
          list: [
            'View and edit your data in the app; export your feeds to an OPML file from Settings.',
            'Delete your account from the Account screen: all server data is deleted immediately; older backups expire within 7 days.',
            'Sign out another device from the device list.',
            'For any other personal-data request, contact us as below.'
          ]
        }
      ]
    },
    {
      title: '7. Children',
      blocks: [{ p: 'If you are under 16, use RSS Reader without an account, or create one with a parent’s or guardian’s consent.' }]
    },
    {
      title: '8. Changes',
      blocks: [{ p: 'When this policy changes, the date at the top changes too. We will announce significant changes to how data is used inside the app.' }]
    }
  ]
};

const termsVi: LegalDoc = {
  title: 'Điều khoản sử dụng',
  intro: 'Khi dùng RSS Reader, bạn đồng ý với các điều khoản dưới đây. Tài khoản là không bắt buộc; các điều khoản về tài khoản chỉ áp dụng khi bạn tạo tài khoản.',
  sections: [
    {
      title: '1. Dịch vụ',
      blocks: [{ p: 'RSS Reader là ứng dụng đọc tin miễn phí, được cung cấp "nguyên trạng". Chúng tôi có thể thay đổi, tạm ngừng hoặc ngừng một phần hay toàn bộ dịch vụ; với thay đổi lớn sẽ cố gắng báo trước trong ứng dụng.' }]
    },
    {
      title: '2. Nội dung từ các nguồn tin',
      blocks: [
        {
          list: [
            'Bài viết, hình ảnh, video và podcast thuộc về bên đăng tải. RSS Reader chỉ hiển thị lại nội dung từ các nguồn bạn chọn, không kiểm duyệt và không chịu trách nhiệm về nội dung đó.',
            'Tính năng tải toàn bài và đọc offline chỉ dành cho việc đọc cá nhân. Bạn tự chịu trách nhiệm tuân thủ điều khoản của trang nguồn.'
          ]
        }
      ]
    },
    {
      title: '3. Tài khoản',
      blocks: [
        {
          list: [
            'Dùng email thật của bạn và giữ bí mật mật khẩu. Bạn chịu trách nhiệm cho hoạt động trên tài khoản của mình.',
            'Hiện chưa có khôi phục mật khẩu qua email. Nếu quên mật khẩu, dữ liệu trên máy của bạn vẫn còn, nhưng có thể không lấy lại được tài khoản.'
          ]
        }
      ]
    },
    {
      title: '4. Sử dụng hợp lệ',
      blocks: [
        { p: 'Bạn không được:' },
        {
          list: [
            'Dùng máy chủ tải tin của RSS Reader như một proxy đa năng, để tải dồn dập hoặc tải nội dung không phải tin tức.',
            'Tìm cách vượt giới hạn tần suất, tấn công, dò quét hoặc làm gián đoạn dịch vụ.',
            'Truy cập hoặc tìm cách truy cập dữ liệu của người khác.'
          ]
        }
      ]
    },
    {
      title: '5. Chấm dứt',
      blocks: [{ p: 'Bạn có thể xoá tài khoản bất cứ lúc nào trong màn Tài khoản. Chúng tôi có thể khoá hoặc xoá tài khoản vi phạm mục 4.' }]
    },
    {
      title: '6. Giới hạn trách nhiệm',
      blocks: [
        { p: 'Chúng tôi cố gắng giữ dịch vụ ổn định và dữ liệu an toàn nhưng không bảo đảm dịch vụ luôn liên tục hay không có lỗi. Trong phạm vi pháp luật cho phép, chúng tôi không chịu trách nhiệm cho thiệt hại gián tiếp hoặc việc mất dữ liệu.' },
        { p: 'Dữ liệu chính nằm trên máy của bạn; hãy xuất OPML định kỳ nếu danh sách nguồn quan trọng với bạn.' }
      ]
    },
    {
      title: '7. Thay đổi điều khoản',
      blocks: [{ p: 'Khi điều khoản thay đổi, ngày cập nhật ở đầu trang sẽ đổi theo. Tiếp tục dùng RSS Reader sau thay đổi nghĩa là bạn đồng ý với điều khoản mới.' }]
    },
    {
      title: '8. Luật áp dụng',
      blocks: [{ p: 'Điều khoản này được điều chỉnh bởi pháp luật Việt Nam.' }]
    }
  ]
};

const termsEn: LegalDoc = {
  title: 'Terms of Use',
  intro: 'By using RSS Reader you agree to these terms. An account is optional; the account terms apply only if you create one.',
  sections: [
    {
      title: '1. The service',
      blocks: [{ p: 'RSS Reader is a free reading app provided “as is”. We may change, suspend or discontinue part or all of the service; we will try to announce major changes in the app beforehand.' }]
    },
    {
      title: '2. Content from feeds',
      blocks: [
        {
          list: [
            'Articles, images, videos and podcasts belong to their publishers. RSS Reader only displays content from sources you choose; it does not moderate that content and is not responsible for it.',
            'Full-article loading and offline reading are for personal reading only. You are responsible for following the source sites’ terms.'
          ]
        }
      ]
    },
    {
      title: '3. Accounts',
      blocks: [
        {
          list: [
            'Use your real email address and keep your password secret. You are responsible for activity on your account.',
            'Password reset by email is not available yet. If you forget your password, the data on your device remains, but the account may not be recoverable.'
          ]
        }
      ]
    },
    {
      title: '4. Acceptable use',
      blocks: [
        { p: 'You must not:' },
        {
          list: [
            'Use RSS Reader’s fetch proxy as a general-purpose proxy, for bulk downloading, or for anything other than news content.',
            'Try to bypass rate limits, attack, scan or disrupt the service.',
            'Access, or try to access, other people’s data.'
          ]
        }
      ]
    },
    {
      title: '5. Termination',
      blocks: [{ p: 'You can delete your account at any time from the Account screen. We may suspend or delete accounts that break section 4.' }]
    },
    {
      title: '6. Limitation of liability',
      blocks: [
        { p: 'We work to keep the service reliable and data safe but do not guarantee uninterrupted or error-free operation. To the extent permitted by law, we are not liable for indirect damages or data loss.' },
        { p: 'Your primary data lives on your device; export OPML regularly if your feed list matters to you.' }
      ]
    },
    {
      title: '7. Changes to these terms',
      blocks: [{ p: 'When these terms change, the date at the top changes too. Continuing to use RSS Reader after a change means you accept the new terms.' }]
    },
    {
      title: '8. Governing law',
      blocks: [{ p: 'These terms are governed by the laws of Vietnam.' }]
    }
  ]
};

export const DOCS: Record<'privacy' | 'terms', Record<Lang, LegalDoc>> = {
  privacy: { vi: privacyVi, en: privacyEn },
  terms: { vi: termsVi, en: termsEn }
};
