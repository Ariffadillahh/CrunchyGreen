// "use client";

// import { useRouter } from "next/navigation";
// import { useLogout } from "@/hooks/useAuth";

// export default function LogoutPage() {
//   const router = useRouter();
//   const logoutMutation = useLogout();

//   const handleLogout = (e: React.MouseEvent<HTMLButtonElement>) => {
//     e.preventDefault();
//     e.stopPropagation();
//     logoutMutation.mutate();
//   };

//   return (
//     <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-4 dark:bg-gray-900">
//       <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-md dark:bg-gray-800 text-center space-y-5">
//         <div className="space-y-2">
//           <h2 className="text-xl font-bold text-gray-900 dark:text-white">
//             Konfirmasi Keluar
//           </h2>
//           <p className="text-sm text-gray-500 dark:text-gray-400">
//             Apakah Anda yakin ingin keluar dari akun Anda?
//           </p>
//         </div>

//         <div className="flex flex-col gap-3">
//           <button
//             type="button"
//             onClick={handleLogout}
//             disabled={logoutMutation.isPending}
//             className="flex w-full items-center justify-center rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-500 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50 transition-colors"
//           >
//             {logoutMutation.isPending ? (
//               <>
//                 <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
//                 Sedang Keluar...
//               </>
//             ) : (
//               "Ya, Keluar"
//             )}
//           </button>

//           <button
//             type="button"
//             onClick={() => router.back()}
//             disabled={logoutMutation.isPending}
//             className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700 focus:outline-none transition-colors"
//           >
//             Batal
//           </button>
//         </div>
//       </div>
//     </div>
//   );
// }

import React from "react";

const page = () => {
  return <div>page</div>;
};

export default page;
