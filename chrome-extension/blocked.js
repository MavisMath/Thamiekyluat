const params = new URLSearchParams(window.location.search);
const title = params.get("title") || "Hoàn thành cam kết hôm nay để mở khóa Két Sắt";
const taskUrl = params.get("taskUrl") || "https://thamiekyluat.vercel.app";

document.getElementById("taskTitle").textContent = title;

const btn = document.getElementById("goTaskBtn");
if (taskUrl.startsWith("http://") || taskUrl.startsWith("https://")) {
  btn.href = taskUrl;
} else {
  btn.href = "https://thamiekyluat.vercel.app";
}
