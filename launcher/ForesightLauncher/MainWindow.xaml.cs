using System.Diagnostics;
using System.IO;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Animation;

namespace ForesightLauncher;

public partial class MainWindow : Window
{
    private bool isLaunching = false;
    private readonly string username;
    private readonly string token;

    public MainWindow(string username, string token)
    {
        InitializeComponent();
        MouseLeftButtonDown += (s, e) => DragMove();

        this.username = username;
        this.token = token;
    }

    private void CloseButton_Click(object sender, RoutedEventArgs e)
    {
        Close();
    }

    private async void LaunchButton_Click(object sender, RoutedEventArgs e)
    {
        if (isLaunching) return;
        isLaunching = true;

        LaunchButton.IsEnabled = false;
        LaunchButton.Content = "LAUNCHING...";

        try
        {
            // Step 1: Launch Memory Reader
            await UpdateStatus("Launching Memory Reader...", 33, MemoryReaderStatus);
            if (!File.Exists("../../usermode/release/usermode.exe"))
            {
                MessageBox.Show("usermode.exe not found!\nPlease build the usermode project first.",
                    "Error", MessageBoxButton.OK, MessageBoxImage.Error);
                ResetLauncher();
                return;
            }

            Process.Start(new ProcessStartInfo
            {
                FileName = "../../usermode/release/usermode.exe",
                WorkingDirectory = "../../usermode/release",
                UseShellExecute = true
            });

            await Task.Delay(2000);

            // Step 2: Launch Web Server
            await UpdateStatus("Starting Web Server...", 66, WebServerStatus);
            if (!Directory.Exists("../../webapp"))
            {
                MessageBox.Show("webapp directory not found!", "Error",
                    MessageBoxButton.OK, MessageBoxImage.Error);
                ResetLauncher();
                return;
            }

            var useProduction = Directory.Exists("../../webapp/dist");
            var serverProcess = new ProcessStartInfo
            {
                FileName = "cmd.exe",
                Arguments = useProduction
                    ? "/k \"cd ../../webapp && node production-server.js\""
                    : "/k \"cd ../../webapp && npm run dev\"",
                UseShellExecute = true,
                CreateNoWindow = false
            };

            Process.Start(serverProcess);
            await Task.Delay(3000);

            // Step 3: Open Browser
            await UpdateStatus("Opening Browser...", 100, BrowserStatus);
            Process.Start(new ProcessStartInfo
            {
                FileName = "http://localhost:5173",
                UseShellExecute = true
            });

            await Task.Delay(1000);

            // Success
            StatusText.Text = "Launched successfully!";
            LaunchButton.Content = "CLOSE";
            LaunchButton.IsEnabled = true;
            LaunchButton.Click -= LaunchButton_Click;
            LaunchButton.Click += (s, e) => Close();
        }
        catch (Exception ex)
        {
            MessageBox.Show($"Launch failed: {ex.Message}", "Error",
                MessageBoxButton.OK, MessageBoxImage.Error);
            ResetLauncher();
        }
    }

    private async Task UpdateStatus(string message, double progress, System.Windows.Shapes.Ellipse statusIndicator)
    {
        StatusText.Text = message;

        var animation = new DoubleAnimation
        {
            To = ActualWidth * progress / 100 - 80,
            Duration = TimeSpan.FromMilliseconds(300),
            EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut }
        };

        ProgressBar.BeginAnimation(WidthProperty, animation);
        statusIndicator.Fill = new SolidColorBrush(Color.FromRgb(0, 255, 136));

        await Task.Delay(500);
    }

    private void ResetLauncher()
    {
        isLaunching = false;
        LaunchButton.IsEnabled = true;
        LaunchButton.Content = "LAUNCH";
        StatusText.Text = "Ready to launch";
        ProgressBar.Width = 0;
        MemoryReaderStatus.Fill = new SolidColorBrush(Color.FromRgb(51, 51, 51));
        WebServerStatus.Fill = new SolidColorBrush(Color.FromRgb(51, 51, 51));
        BrowserStatus.Fill = new SolidColorBrush(Color.FromRgb(51, 51, 51));
    }
}