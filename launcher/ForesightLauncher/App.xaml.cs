using System.Configuration;
using System.Data;
using System.Windows;

namespace ForesightLauncher;

/// <summary>
/// Interaction logic for App.xaml
/// </summary>
public partial class App : Application
{
    protected override void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        var loginWindow = new LoginWindow();
        loginWindow.ShowDialog();

        if (loginWindow.LoginSuccessful)
        {
            var mainWindow = new MainWindow(loginWindow.Username, loginWindow.Token);
            mainWindow.Show();
        }
        else
        {
            Shutdown();
        }
    }
}

